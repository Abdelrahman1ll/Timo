import { ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, LessThan, Not, Repository } from 'typeorm';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { found } from '../../common/ownership';
import { deleteRow, updateRow, upsertRow } from '../../database/queries';
import { FamilyMember } from '../families/entities/family-member.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { SettingsService } from '../settings/settings.service';
import type { DeviceInfoDto } from './dto/device-info.dto';
import type { UpdateDeviceDto } from './dto/update-device.dto';
import { Device } from './entities/device.entity';
import { deviceMessage } from './helpers/messages';

const UNREACHABLE_AFTER_MS = 60 * 60_000;
/** Heartbeats come every minute; Android may hold them back for a while when the screen is off. */
export const OFFLINE_AFTER_MS = 10 * 60_000;

const hash = (token: string) => createHash('sha256').update(token).digest('hex');

@Injectable()
export class DevicesService {
  constructor(
    @InjectRepository(Device) private readonly devices: Repository<Device>,
    @InjectRepository(FamilyMember) private readonly members: Repository<FamilyMember>,
    private readonly notifications: NotificationsService,
    private readonly settings: SettingsService,
  ) {}

  async register(userId: string, { installationId, name, platform, osVersion, appVersion }: DeviceInfoDto) {
    const row = { userId, installationId, name, platform, osVersion, appVersion, lastSeenAt: new Date() };
    await upsertRow(this.devices, row, ['userId', 'installationId']);
    return this.devices.findOneByOrFail({ userId, installationId });
  }

  list(userId: string) {
    return this.devices.find({ where: { userId }, order: { lastSeenAt: 'DESC' } });
  }

  async update(userId: string, id: string, dto: UpdateDeviceDto) {
    const current = found(await this.devices.findOne({ where: { id, userId } }), 'Device');
    // One physical token must never receive another account's notifications.
    if (dto.pushToken) await this.devices.update({ pushToken: dto.pushToken, id: Not(id) }, { pushToken: null });
    const monitored = ['usageAccess', 'overlay', 'monitoring', 'deviceOwner', 'uninstallBlocked', 'servicesProtected', 'guard'];
    const lost = monitored.filter((key) => current.capabilities?.[key] === true && dto.capabilities?.[key] === false);
    if (lost.length) await this.reportProtectionLoss(id, current.lastSeenAt.toISOString(), lost);
    if (current.offlineSince) await this.cameBack(id, current.offlineSince);
    const updated = await updateRow(this.devices, { id, userId }, { ...dto, lastSeenAt: new Date() }, 'Device');
    return updated;
  }

  /** A new token each time, so an old installation stops being able to check in. */
  async heartbeatToken(userId: string, id: string) {
    const token = randomBytes(32).toString('base64url');
    await updateRow(this.devices, { id, userId }, { heartbeatTokenHash: hash(token) }, 'Device');
    return { token };
  }

  async heartbeat(id: string, token: string) {
    const device = await this.devices.findOne({
      where: { id },
      select: { id: true, userId: true, offlineSince: true, heartbeatTokenHash: true },
    });
    const expected = device?.heartbeatTokenHash;
    if (!expected || !timingSafeEqual(Buffer.from(hash(token)), Buffer.from(expected))) throw new UnauthorizedException();
    const now = new Date();
    await this.devices.update({ id }, { lastHeartbeatAt: now, lastSeenAt: now });
    if (device.offlineSince) await this.cameBack(id, device.offlineSince);
    // The reply carries what push could not: a phone without Google services never gets FCM.
    const notices = await this.notifications.undelivered(device.userId, id).catch(() => []);
    return { notices };
  }

  /** Phones with a background service: silence for a few minutes means no internet. */
  @Cron(CronExpression.EVERY_MINUTE)
  async alertOfflineDevices() {
    const cutoff = new Date(Date.now() - OFFLINE_AFTER_MS);
    const silent = await this.devices.find({
      where: { lastHeartbeatAt: LessThan(cutoff), lastSeenAt: LessThan(cutoff), offlineSince: IsNull() },
    });
    for (const device of silent) {
      // One conditional statement claims it, even with several servers.
      const { affected } = await this.devices.update({ id: device.id, offlineSince: IsNull() }, { offlineSince: device.lastSeenAt });
      if (!affected) continue;
      if (await this.notifications.appRemoved(device.id)) await this.tellRemoved(device);
      else await this.tellParent(device.id, 'offline', 'DEVICE_OFFLINE', `device-offline:${device.id}:${device.lastSeenAt.getTime()}`);
    }
  }

  /** The push provider can take a while to refuse a removed app, so offline phones are asked again. */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async findRemovedApps() {
    const offline = await this.devices.find({ where: { offlineSince: Not(IsNull()) } });
    for (const device of offline) {
      if (await this.notifications.appRemoved(device.id)) await this.tellRemoved(device);
    }
  }

  private tellRemoved({ id, lastSeenAt }: Device) {
    return this.tellParent(id, 'appRemoved', 'DEVICE_REMOVED', `device-app-removed:${id}:${lastSeenAt.getTime()}`);
  }

  private async cameBack(id: string, since: Date) {
    const { affected } = await this.devices.update({ id, offlineSince: Not(IsNull()) }, { offlineSince: null });
    if (affected) await this.tellParent(id, 'online', 'DEVICE_ONLINE', `device-online:${id}:${since.getTime()}`);
  }

  /** Phones that have never sent a heartbeat only check in when the app runs, so they get an hour. */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async alertUnreachableDevices() {
    const cutoff = new Date(Date.now() - UNREACHABLE_AFTER_MS);
    const stale = await this.devices.find({ where: { lastSeenAt: LessThan(cutoff), lastHeartbeatAt: IsNull() } });
    for (const device of stale) {
      await this.tellParent(device.id, 'unreachable', 'DEVICE_UNREACHABLE', `device-unreachable:${device.id}:${device.lastSeenAt.toISOString()}`);
    }
  }

  private reportProtectionLoss(deviceId: string, previousCheckIn: string, lost: string[]) {
    return this.tellParent(deviceId, 'protection', 'DEVICE_PROTECTION', `device-protection:${deviceId}:${previousCheckIn}:${lost.sort().join(',')}`);
  }

  /** Nothing is sent about a device that is not a connected child's phone. */
  private async tellParent(deviceId: string, kind: Parameters<typeof deviceMessage>[0], type: string, dedupeKey: string) {
    const member = await this.members.findOne({ where: { deviceId }, relations: { family: true, child: true } });
    const parentId = member?.family?.parentId;
    if (!parentId) return;
    const { language } = await this.settings.get(parentId);
    await this.notifications.alert(parentId, {
      type: 'SYSTEM',
      ...deviceMessage(kind, language, member.child!.name),
      data: { type, childId: member.childId, deviceId },
      dedupeKey,
    });
  }

  /**
   * A phone linked to a child belongs to that child's account alone. When another account (or a new
   * one) tries to sign in on it, the parent is told and the caller is refused.
   */
  async refuseOtherAccount(device: DeviceInfoDto | undefined, userId?: string) {
    if (!device) return;
    const rows = await this.devices.find({ where: { installationId: device.installationId }, select: { id: true } });
    if (!rows.length) return;
    const member = await this.members.findOne({ where: { deviceId: In(rows.map(({ id }) => id)) } });
    if (!member || member.childId === userId) return;
    await this.tellParent(member.deviceId!, 'otherAccount', 'CHILD_OTHER_ACCOUNT', `child-other-account:${member.deviceId}:${Date.now()}`);
    throw new ForbiddenException('This phone is linked to another account');
  }

  /** Tells the parent something happened to their child's account; nothing is sent for anyone else. */
  async tellParentOfChild(childId: string, kind: Parameters<typeof deviceMessage>[0], type: string) {
    const member = await this.members.findOne({ where: { childId }, relations: { family: true, child: true } });
    const parentId = member?.family?.parentId;
    if (!parentId) return;
    const { language } = await this.settings.get(parentId);
    await this.notifications.alert(parentId, {
      type: 'SYSTEM',
      ...deviceMessage(kind, language, member.child!.name),
      data: { type, childId },
      dedupeKey: `${type.toLowerCase()}:${childId}:${Date.now()}`,
    });
  }

  /** Removing a device also deletes its sessions (cascade), signing it out. */
  async remove(userId: string, id: string) {
    const removed = await deleteRow(this.devices, { id, userId }, 'Device');
    await this.tellParentOfChild(userId, 'deviceRemoved', 'CHILD_DEVICE_REMOVED').catch(() => undefined);
    return removed;
  }
}
