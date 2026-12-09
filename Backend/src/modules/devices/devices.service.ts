import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, Not, Repository } from 'typeorm';
import { found } from '../../common/ownership';
import { deleteRow, updateRow, upsertRow } from '../../database/queries';
import { FamilyMember } from '../families/entities/family-member.entity';
import { NotificationsService } from '../notifications/notifications.service';
import type { DeviceInfoDto } from './dto/device-info.dto';
import type { UpdateDeviceDto } from './dto/update-device.dto';
import { Device } from './entities/device.entity';

const UNREACHABLE_AFTER_MS = 60 * 60_000;

@Injectable()
export class DevicesService {
  constructor(
    @InjectRepository(Device) private readonly devices: Repository<Device>,
    @InjectRepository(FamilyMember) private readonly members: Repository<FamilyMember>,
    private readonly notifications: NotificationsService,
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
    if (lost.length) await this.reportProtectionLoss(id, current.name, current.lastSeenAt.toISOString(), lost);
    const updated = await updateRow(this.devices, { id, userId }, { ...dto, lastSeenAt: new Date() }, 'Device');
    return updated;
  }

  @Cron(CronExpression.EVERY_5_MINUTES)
  async alertUnreachableDevices() {
    const cutoff = new Date(Date.now() - UNREACHABLE_AFTER_MS);
    const stale = await this.devices.find({ where: { lastSeenAt: LessThan(cutoff) } });
    for (const device of stale) {
      const member = await this.members.findOne({ where: { deviceId: device.id }, relations: { family: true, child: true } });
      if (!member?.family?.parentId) continue;
      const lastSeen = device.lastSeenAt.toISOString();
      await this.notifications.alert(member.family.parentId, {
        type: 'SYSTEM',
        title: 'Child device is unreachable',
        body: `${member.child?.name ?? device.name}'s device (${device.name}) has not checked in since ${lastSeen}. This does not confirm that the app was uninstalled.`,
        data: { type: 'DEVICE_UNREACHABLE', childId: member.childId, deviceId: device.id, lastSeenAt: lastSeen },
        dedupeKey: `device-unreachable:${device.id}:${lastSeen}`,
      });
    }
  }

  private async reportProtectionLoss(deviceId: string, deviceName: string, previousCheckIn: string, lost: string[]) {
    const member = await this.members.findOne({ where: { deviceId }, relations: { family: true, child: true } });
    if (!member?.family?.parentId) return;
    const detectedAt = new Date().toISOString();
    await this.notifications.alert(member.family.parentId, {
      type: 'SYSTEM',
      title: 'Child protection changed',
      body: `A protection capability (${lost.join(', ')}) is no longer active on ${member.child?.name ?? deviceName}'s device.`,
      data: { type: 'DEVICE_PROTECTION', childId: member.childId, deviceId, detectedAt },
      dedupeKey: `device-protection:${deviceId}:${previousCheckIn}:${lost.sort().join(',')}`,
    });
  }

  /** Removing a device also deletes its sessions (cascade), signing it out. */
  remove(userId: string, id: string) {
    return deleteRow(this.devices, { id, userId }, 'Device');
  }
}
