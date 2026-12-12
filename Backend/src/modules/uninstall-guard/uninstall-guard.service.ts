import { ConflictException, ForbiddenException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { verify } from 'argon2';
import { createHash, randomBytes } from 'node:crypto';
import { IsNull, MoreThan, Repository } from 'typeorm';
import type { AuthUser } from '../../common/auth';
import { NotificationsService } from '../notifications/notifications.service';
import { DevicesService } from '../devices/devices.service';
import type { PHONE_APPROVALS } from '../devices/helpers/messages';
import { Device } from '../devices/entities/device.entity';
import { FamilyMember } from '../families/entities/family-member.entity';
import { User } from '../users/entities/user.entity';
import { RemovalAuthorization } from './entities/removal-authorization.entity';

const AUTHORIZATION_TTL_MS = 5 * 60_000;
@Injectable()
export class UninstallGuardService {
  constructor(
    @InjectRepository(FamilyMember) private readonly members: Repository<FamilyMember>,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Device) private readonly devices: Repository<Device>,
    @InjectRepository(RemovalAuthorization) private readonly authorizations: Repository<RemovalAuthorization>,
    private readonly notifications: NotificationsService,
    private readonly devicesService: DevicesService,
  ) {}

  /**
   * Checks the password a child typed against their parent's. A child nobody supervises has no parent
   * password to ask for, so nothing stops them. A wrong password is 403, not 401: the child's session
   * is fine and the app must not try to refresh it.
   */
  async verifyParent(parentId: string, password: string) {
    const parent = await this.users.findOne({ where: { id: parentId }, select: { id: true, passwordHash: true } });
    if (!parent?.passwordHash) throw new ForbiddenException('Incorrect parent password');
    if (!(await verify(parent.passwordHash, password))) throw new ForbiddenException('Incorrect parent password');
  }

  /**
   * The parent types their password on the child's phone to let Timo be removed from it, or its
   * protection changed. The parent is told every time, whether the password was right or not.
   */
  async verifyForChild(childId: string, password: string, action: (typeof PHONE_APPROVALS)[number] = 'UNINSTALL') {
    const supervised = await this.devicesService.approveChildAction(childId, action, password);
    if (!supervised) throw new ForbiddenException('Incorrect parent password');
  }

  async authorizeRemoval(parentId: string, childId: string, password: string) {
    await this.verifyParent(parentId, password);
    const member = await this.members.findOne({ where: { childId }, relations: { family: true } });
    if (!member || member.family?.parentId !== parentId || !member.deviceId) throw new NotFoundException('Child device not found');
    const device = await this.devices.findOne({
      where: { id: member.deviceId, userId: childId },
      select: { id: true, platform: true, pushToken: true, capabilities: true },
    });
    if (!device || device.platform !== 'ANDROID') throw new ConflictException('Removal authorization requires the linked Android device');
    if (device.capabilities?.deviceOwner !== true || device.capabilities.uninstallBlocked !== true) {
      throw new ConflictException('Android Device Owner protection is not active on the child device');
    }
    if (!device.pushToken) throw new ConflictException('The child device is not reachable for authorization');

    const token = randomBytes(32).toString('hex');
    const expiresAt = new Date(Date.now() + AUTHORIZATION_TTL_MS);
    await this.authorizations.delete({ deviceId: device.id });
    const { identifiers } = await this.authorizations.insert({
      parentId,
      childId,
      deviceId: device.id,
      tokenHash: createHash('sha256').update(token).digest('hex'),
      expiresAt,
      consumedAt: null,
    });
    const id = identifiers[0]?.id as string | undefined;
    if (!id) throw new ServiceUnavailableException('Could not create removal authorization');

    const accepted = await this.notifications.pushToDevice(childId, device.id, {
      data: { type: 'UNINSTALL_AUTHORIZATION', token },
    });
    if (!accepted) {
      await this.authorizations.delete({ id });
      throw new ServiceUnavailableException('Could not deliver authorization to the child device');
    }
    return { expiresAt };
  }

  async consumeRemovalAuthorization(user: AuthUser, token: string) {
    if (!user.deviceId) throw new ForbiddenException('A registered child device is required');
    const tokenHash = createHash('sha256').update(token).digest('hex');
    const now = new Date();
    const authorization = await this.authorizations.findOne({
      where: { tokenHash, childId: user.id, deviceId: user.deviceId, consumedAt: IsNull(), expiresAt: MoreThan(now) },
    });
    if (!authorization) throw new ForbiddenException('Removal authorization is invalid or expired');
    const { affected } = await this.authorizations.update(
      { id: authorization.id, childId: user.id, deviceId: user.deviceId, consumedAt: IsNull(), expiresAt: MoreThan(now) },
      { consumedAt: now },
    );
    if (!affected) throw new ForbiddenException('Removal authorization is invalid or already used');
    return { expiresAt: authorization.expiresAt };
  }
}
