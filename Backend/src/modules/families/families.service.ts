import { ConflictException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, type EntityManager } from 'typeorm';
import { found } from '../../common/ownership';
import { databaseErrorCode, UNIQUE_VIOLATION } from '../../database/errors';
import { insertIfMissing } from '../../database/queries';
import { NotificationsService } from '../notifications/notifications.service';
import { SyncService } from '../sync/sync.service';
import { FamilyMember } from './entities/family-member.entity';
import { Family } from './entities/family.entity';

@Injectable()
export class FamiliesService {
  constructor(
    @InjectRepository(Family) private readonly families: Repository<Family>,
    @InjectRepository(FamilyMember) private readonly memberships: Repository<FamilyMember>,
    private readonly notifications: NotificationsService,
    private readonly sync: SyncService,
  ) {}

  /** The parent's family, created on first use. */
  async ensure(parentId: string) {
    const existing = await this.families.findOneBy({ parentId });
    if (existing) return existing;
    await insertIfMissing(this.families, { parentId });
    return this.families.findOneByOrFail({ parentId });
  }

  byId(id: string) {
    return this.families.findOneByOrFail({ id });
  }

  private membersOf(familyId: string) {
    return this.memberships.find({ where: { familyId }, relations: { child: true, device: true }, order: { createdAt: 'ASC' } });
  }

  /** The parent's children, in the order they connected. */
  async members(parentId: string) {
    return this.membersOf((await this.ensure(parentId)).id);
  }

  /** The parent's view: every connected child and the state of their device. */
  async overview(parentId: string) {
    const { id, name } = await this.ensure(parentId);
    const members = await this.membersOf(id);
    return {
      id,
      name,
      children: members.map(({ childId, child, device, createdAt }) => ({
        id: childId,
        name: child!.name,
        email: child!.email,
        connectedAt: createdAt,
        device: device
          ? {
              id: device.id,
              name: device.name,
              platform: device.platform,
              osVersion: device.osVersion,
              lastSeenAt: device.lastSeenAt,
              lastSyncAt: device.lastSyncAt,
            }
          : null,
      })),
    };
  }

  async rename(parentId: string, name: string) {
    const { id } = await this.ensure(parentId);
    await this.families.update({ id }, { name });
    return this.overview(parentId);
  }

  /** What a connected child may know about their family; null when not connected. */
  async membership(childId: string) {
    const member = await this.memberships.findOne({ where: { childId }, relations: { family: { parent: true } } });
    if (!member) return null;
    const { family, createdAt } = member;
    return { familyName: family!.name, parentName: family!.parent!.name, connectedAt: createdAt };
  }

  memberByChild(childId: string) {
    return this.memberships.findOneBy({ childId });
  }

  /** A child of this parent's family with their device; anyone else's child answers 404. */
  async childOf(parentId: string, childId: string) {
    const { id: familyId } = await this.ensure(parentId);
    return found(await this.memberships.findOne({ where: { familyId, childId }, relations: { child: true, device: true } }), 'Child');
  }

  /** Who to tell about a child, looked up from their membership. */
  async parentOf(memberId: string) {
    const member = await this.memberships.findOne({ where: { id: memberId }, relations: { family: true, child: true } });
    return member ? { parentId: member.family!.parentId, childId: member.childId, childName: member.child!.name } : null;
  }

  /** Reattaches the existing account relationship to the child's current installation. */
  async reconnectDevice(childId: string, deviceId: string) {
    const member = found(await this.memberships.findOne({ where: { childId }, relations: { family: true } }), 'Child');
    if (member.deviceId !== deviceId) {
      const { affected } = await this.memberships.update({ id: member.id }, { deviceId });
      found(affected || null, 'Child');
      await this.notifications.pushToUser(member.family!.parentId, { data: { type: 'FAMILY' } });
    }
    return { connected: true };
  }

  /** Part of the caller's transaction, so an approval and the connection happen together. */
  async addMember(manager: EntityManager, member: { familyId: string; childId: string; deviceId: string }) {
    try {
      await manager.getRepository(FamilyMember).insert(member);
    } catch (error) {
      if (databaseErrorCode(error) === UNIQUE_VIOLATION) throw new ConflictException('This child is already connected');
      throw error;
    }
  }

  async removeChild(parentId: string, childId: string) {
    const { id: familyId } = await this.ensure(parentId);
    const { affected } = await this.memberships.delete({ familyId, childId });
    found(affected || null, 'Child');
    await this.notifications.pushToUser(childId, { data: { type: 'FAMILY' } });
    // The parent's rules went with the connection.
    await this.sync.bump(childId);
  }
}
