import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, IsNull, LessThan, MoreThan, Repository } from 'typeorm';
import type { AuthUser } from '../../common/auth';
import { found } from '../../common/ownership';
import { insertRow } from '../../database/queries';
import { FamiliesService } from '../families/families.service';
import { NotificationsService } from '../notifications/notifications.service';
import { SyncService } from '../sync/sync.service';
import { UserSettings } from '../settings/entities/user-settings.entity';
import { User } from '../users/entities/user.entity';
import { PairingCode } from './entities/pairing-code.entity';
import { PairingRequest, PairingStatus } from './entities/pairing-request.entity';
import { requestMessage } from './helpers/messages';
import { CODE_TTL_MS, hashCode, newCode } from './helpers/pairing-code';

@Injectable()
export class PairingService {
  constructor(
    @InjectRepository(PairingCode) private readonly codes: Repository<PairingCode>,
    @InjectRepository(PairingRequest) private readonly requests: Repository<PairingRequest>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(UserSettings) private readonly settings: Repository<UserSettings>,
    @InjectDataSource() private readonly database: DataSource,
    private readonly families: FamiliesService,
    private readonly notifications: NotificationsService,
    private readonly sync: SyncService,
  ) {}

  /** A family has one live code: asking for another withdraws the previous one. */
  async createCode(parentId: string) {
    const { id: familyId } = await this.families.ensure(parentId);
    await this.codes.delete({ familyId });
    const code = newCode();
    const expiresAt = new Date(Date.now() + CODE_TTL_MS);
    await this.codes.insert({ familyId, codeHash: hashCode(code), expiresAt });
    return { code, expiresAt };
  }

  /** Uses up a code and leaves a request waiting for the parent. Connects nothing yet. */
  async request({ id: childId, deviceId }: AuthUser, code: string) {
    if (!deviceId) throw new BadRequestException('Sign in from the device you want to connect');
    if (await this.families.membership(childId)) throw new ConflictException('This account is already connected');

    const familyId = await this.database.transaction(async (manager) => {
      const codes = manager.getRepository(PairingCode);
      const usable = { codeHash: hashCode(code), usedAt: IsNull(), expiresAt: MoreThan(new Date()) };
      const invitation = await codes.findOneBy(usable);
      // One conditional statement, so a code cannot be claimed twice.
      const claimed = invitation && (await codes.update({ id: invitation.id, ...usable }, { usedAt: new Date() })).affected === 1;
      if (!invitation || !claimed) throw new NotFoundException('Invalid or expired code');
      const requests = manager.getRepository(PairingRequest);
      await requests.update({ childId, status: PairingStatus.PENDING }, { status: PairingStatus.CANCELLED });
      await insertRow(requests, { familyId: invitation.familyId, childId, deviceId });
      return invitation.familyId;
    });

    await this.tellParent(familyId, childId);
    return this.status(childId);
  }

  private async tellParent(familyId: string, childId: string) {
    const { parentId } = await this.families.byId(familyId);
    const child = await this.users.findOneByOrFail({ id: childId });
    const settings = await this.settings.findOneBy({ userId: parentId });
    await this.notifications.pushToUser(parentId, { ...requestMessage(settings?.language, child.name), data: { type: 'FAMILY' } });
  }

  /** Where the child stands: connected, waiting for approval, or neither. */
  async status(childId: string) {
    const family = await this.families.membership(childId);
    if (family) return { status: 'CONNECTED' as const, ...family };
    const pending = await this.requests.findOne({
      where: { childId, status: PairingStatus.PENDING },
      relations: { family: { parent: true } },
    });
    if (pending) return { status: 'PENDING' as const, requestId: pending.id, parentName: pending.family!.parent!.name };
    return { status: 'NONE' as const };
  }

  async cancel(childId: string, id: string) {
    const { affected } = await this.requests.update(
      { id, childId, status: PairingStatus.PENDING },
      { status: PairingStatus.CANCELLED },
    );
    found(affected || null, 'Request');
  }

  async pending(parentId: string) {
    const { id: familyId } = await this.families.ensure(parentId);
    const rows = await this.requests.find({
      where: { familyId, status: PairingStatus.PENDING },
      relations: { child: true, device: true },
      order: { createdAt: 'ASC' },
    });
    return rows.map(({ id, child, device, createdAt }) => ({
      id,
      childName: child!.name,
      childEmail: child!.email,
      deviceName: device!.name,
      platform: device!.platform,
      requestedAt: createdAt,
    }));
  }

  async approve(parentId: string, id: string) {
    await this.decide(parentId, id, PairingStatus.APPROVED);
    return this.families.overview(parentId);
  }

  async reject(parentId: string, id: string) {
    await this.decide(parentId, id, PairingStatus.REJECTED);
  }

  private async decide(parentId: string, id: string, status: PairingStatus) {
    const { id: familyId } = await this.families.ensure(parentId);
    const childId = await this.database.transaction(async (manager) => {
      const requests = manager.getRepository(PairingRequest);
      const { affected } = await requests.update({ id, familyId, status: PairingStatus.PENDING }, { status });
      found(affected || null, 'Request');
      const request = await requests.findOneByOrFail({ id });
      if (status === PairingStatus.APPROVED) {
        await this.families.addMember(manager, { familyId, childId: request.childId, deviceId: request.deviceId });
      }
      return request.childId;
    });
    await this.notifications.pushToUser(childId, { data: { type: 'FAMILY' } });
    // A newly connected phone syncs at once, which sends its app list.
    if (status === PairingStatus.APPROVED) await this.sync.bump(childId);
  }

  @Cron(CronExpression.EVERY_DAY_AT_4AM)
  async pruneCodes() {
    await this.codes.delete({ expiresAt: LessThan(new Date()) });
  }
}
