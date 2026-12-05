import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Repository } from 'typeorm';
import type { AuthUser } from '../../common/auth';
import { found } from '../../common/ownership';
import { deleteRow, insertRow, updateRow, upsertRow } from '../../database/queries';
import { Device } from '../devices/entities/device.entity';
import { SyncService } from '../sync/sync.service';
import type { CreateGroupDto } from './dto/create-group.dto';
import type { UpdateApplicationDto } from './dto/update-application.dto';
import type { UpdateGroupDto } from './dto/update-group.dto';
import type { UpsertApplicationDto } from './dto/upsert-application.dto';
import { AppGroup } from './entities/app-group.entity';
import { Application } from './entities/application.entity';

@Injectable()
export class ApplicationsService {
  constructor(
    @InjectRepository(Application) private readonly applications: Repository<Application>,
    @InjectRepository(AppGroup) private readonly appGroups: Repository<AppGroup>,
    @InjectRepository(Device) private readonly devices: Repository<Device>,
    @InjectDataSource() private readonly database: DataSource,
    private readonly sync: SyncService,
  ) {}

  list(userId: string) {
    return this.applications.find({ where: { userId }, order: { displayName: 'ASC' } });
  }

  /** Foreign keys from the client must point at the caller's own rows. */
  private async assertOwned(userId: string, groupId?: string | null, deviceId?: string | null) {
    if (groupId) found((await this.appGroups.existsBy({ id: groupId, userId })) || null, 'Group');
    if (deviceId) found((await this.devices.existsBy({ id: deviceId, userId })) || null, 'Device');
  }

  async upsert(user: AuthUser, items: UpsertApplicationDto[]) {
    for (const item of items) await this.assertOwned(user.id, item.groupId, item.deviceId);
    const saved = await this.database.transaction(async (manager) => {
      const repo = manager.getRepository(Application);
      const rows: Application[] = [];
      for (const item of items) {
        const key = { userId: user.id, platform: item.platform, appIdentifier: item.appIdentifier };
        await upsertRow(repo, { ...item, userId: user.id }, Object.keys(key));
        rows.push(await repo.findOneByOrFail(key));
      }
      return rows;
    });
    await this.sync.bump(user.id, user.deviceId);
    return saved;
  }

  async update(user: AuthUser, id: string, dto: UpdateApplicationDto) {
    await this.assertOwned(user.id, dto.groupId);
    const saved = await updateRow(this.applications, { id, userId: user.id }, dto);
    await this.sync.bump(user.id, user.deviceId);
    return saved;
  }

  async remove(user: AuthUser, id: string) {
    await deleteRow(this.applications, { id, userId: user.id }, 'Application');
    await this.sync.bump(user.id, user.deviceId);
  }

  groups(userId: string) {
    return this.appGroups.find({ where: { userId }, relations: { apps: true }, order: { name: 'ASC' } });
  }

  private group(userId: string, id: string) {
    return this.appGroups.findOne({ where: { id, userId }, relations: { apps: true } });
  }

  private async assertApplications(userId: string, ids: string[]) {
    const count = ids.length ? await this.applications.countBy({ userId, id: In(ids) }) : 0;
    found(count === ids.length || null, 'Application');
  }

  async createGroup(user: AuthUser, { applicationIds = [], ...data }: CreateGroupDto) {
    if (data.id) {
      const existing = await this.group(user.id, data.id);
      if (existing) return existing;
    }
    await this.assertApplications(user.id, applicationIds);
    const id = await this.database.transaction(async (manager) => {
      const created = await insertRow(manager.getRepository(AppGroup), { ...data, userId: user.id });
      if (applicationIds.length) {
        await manager.getRepository(Application).update({ userId: user.id, id: In(applicationIds) }, { groupId: created.id });
      }
      return created.id;
    });
    await this.sync.bump(user.id, user.deviceId);
    return this.group(user.id, id);
  }

  async updateGroup(user: AuthUser, id: string, { applicationIds, id: _ignored, ...data }: UpdateGroupDto) {
    if (applicationIds) await this.assertApplications(user.id, applicationIds);
    await this.database.transaction(async (manager) => {
      await updateRow(manager.getRepository(AppGroup), { id, userId: user.id }, data);
      if (!applicationIds) return;
      const members = manager.getRepository(Application);
      await members.update({ userId: user.id, groupId: id }, { groupId: null });
      if (applicationIds.length) await members.update({ userId: user.id, id: In(applicationIds) }, { groupId: id });
    });
    await this.sync.bump(user.id, user.deviceId);
    return this.group(user.id, id);
  }

  async removeGroup(user: AuthUser, id: string) {
    await deleteRow(this.appGroups, { id, userId: user.id }, 'Group');
    await this.sync.bump(user.id, user.deviceId);
  }
}
