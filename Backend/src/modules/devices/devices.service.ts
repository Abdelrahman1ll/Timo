import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { found } from '../../common/ownership';
import { deleteRow, updateRow, upsertRow } from '../../database/queries';
import { FamilyMember } from '../families/entities/family-member.entity';
import { NotificationsService } from '../notifications/notifications.service';
import type { DeviceInfoDto } from './dto/device-info.dto';
import type { UpdateDeviceDto } from './dto/update-device.dto';
import { Device } from './entities/device.entity';

@Injectable()
export class DevicesService {
  private readonly logger = new Logger(DevicesService.name);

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
    const updated = await updateRow(this.devices, { id, userId }, { ...dto, lastSeenAt: new Date() }, 'Device');
    const oldProtection = current.capabilities?.deviceOwner === true && current.capabilities.uninstallBlocked === true;
    const newProtection = updated.capabilities?.deviceOwner === true && updated.capabilities.uninstallBlocked === true;
    if (oldProtection && !newProtection) await this.reportProtectionLoss(id, updated.name);
    return updated;
  }

  private async reportProtectionLoss(deviceId: string, deviceName: string) {
    const member = await this.members.findOne({ where: { deviceId }, relations: { family: true, child: true } });
    if (!member?.family?.parentId) return;
    try {
      await this.notifications.pushToUser(member.family.parentId, {
        title: 'Uninstall protection changed',
        body: `Android uninstall protection is no longer active on ${member.child?.name ?? deviceName}'s device.`,
        data: { type: 'DEVICE_PROTECTION', childId: member.childId },
      });
    } catch (error) {
      this.logger.warn(`Notifying the parent about removal protection on device ${deviceId} failed: ${(error as Error).message}`);
    }
  }

  /** Removing a device also deletes its sessions (cascade), signing it out. */
  remove(userId: string, id: string) {
    return deleteRow(this.devices, { id, userId }, 'Device');
  }
}
