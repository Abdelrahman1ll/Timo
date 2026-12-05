import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Not, Repository } from 'typeorm';
import { found } from '../../common/ownership';
import { deleteRow, updateRow, upsertRow } from '../../database/queries';
import type { DeviceInfoDto } from './dto/device-info.dto';
import type { UpdateDeviceDto } from './dto/update-device.dto';
import { Device } from './entities/device.entity';

@Injectable()
export class DevicesService {
  constructor(@InjectRepository(Device) private readonly devices: Repository<Device>) {}

  async register(userId: string, { installationId, name, platform, osVersion, appVersion }: DeviceInfoDto) {
    const row = { userId, installationId, name, platform, osVersion, appVersion, lastSeenAt: new Date() };
    await upsertRow(this.devices, row, ['userId', 'installationId']);
    return this.devices.findOneByOrFail({ userId, installationId });
  }

  list(userId: string) {
    return this.devices.find({ where: { userId }, order: { lastSeenAt: 'DESC' } });
  }

  async update(userId: string, id: string, dto: UpdateDeviceDto) {
    found((await this.devices.existsBy({ id, userId })) || null, 'Device');
    // One physical token must never receive another account's notifications.
    if (dto.pushToken) await this.devices.update({ pushToken: dto.pushToken, id: Not(id) }, { pushToken: null });
    return updateRow(this.devices, { id, userId }, { ...dto, lastSeenAt: new Date() }, 'Device');
  }

  /** Removing a device also deletes its sessions (cascade), signing it out. */
  remove(userId: string, id: string) {
    return deleteRow(this.devices, { id, userId }, 'Device');
  }
}
