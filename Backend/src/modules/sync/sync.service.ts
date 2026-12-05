import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { found } from '../../common/ownership';
import { addDays, todayIn } from '../../common/time';
import { insertIfMissing } from '../../database/queries';
import { AppLimit } from '../app-limits/entities/app-limit.entity';
import { AppGroup } from '../applications/entities/app-group.entity';
import { Application } from '../applications/entities/application.entity';
import { Device } from '../devices/entities/device.entity';
import { Habit } from '../habits/entities/habit.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { Routine } from '../routines/entities/routine.entity';
import { SettingsService } from '../settings/settings.service';
import { TaskCategory } from '../tasks/entities/task-category.entity';
import { Task } from '../tasks/entities/task.entity';
import { SyncState } from './entities/sync-state.entity';

const HISTORY_DAYS = 35;

@Injectable()
export class SyncService {
  private readonly logger = new Logger(SyncService.name);

  constructor(
    @InjectRepository(SyncState) private readonly states: Repository<SyncState>,
    @InjectRepository(Device) private readonly devices: Repository<Device>,
    @InjectRepository(Task) private readonly tasks: Repository<Task>,
    @InjectRepository(TaskCategory) private readonly categories: Repository<TaskCategory>,
    @InjectRepository(Routine) private readonly routines: Repository<Routine>,
    @InjectRepository(Habit) private readonly habits: Repository<Habit>,
    @InjectRepository(Application) private readonly applications: Repository<Application>,
    @InjectRepository(AppGroup) private readonly groups: Repository<AppGroup>,
    @InjectRepository(AppLimit) private readonly limits: Repository<AppLimit>,
    private readonly notifications: NotificationsService,
    private readonly settings: SettingsService,
  ) {}

  async version(userId: string): Promise<number> {
    const existing = await this.states.findOneBy({ userId });
    if (existing) return existing.version;
    await insertIfMissing(this.states, { userId });
    return (await this.states.findOneByOrFail({ userId })).version;
  }

  /**
   * Call after any change a device must schedule or enforce. Other devices get a
   * silent push; one that misses it catches up on its next launch or reconnect.
   */
  async bump(userId: string, originDeviceId?: string | null): Promise<number> {
    // Incremented inside the database, so concurrent changes never share a version.
    const [{ version }]: { version: number }[] = await this.states.query(
      `INSERT INTO sync_states ("userId", version) VALUES ($1, 2)
       ON CONFLICT ("userId") DO UPDATE SET version = sync_states.version + 1, "updatedAt" = now()
       RETURNING version`,
      [userId],
    );
    // Delivery is best effort and must not delay or fail the write that caused it.
    void this.notifications
      .pushToUser(userId, { data: { type: 'SYNC', version: String(version) } }, { exceptDeviceId: originDeviceId })
      .catch((error: Error) => this.logger.warn(`Sync push failed: ${error.message}`));
    return version;
  }

  /** Everything a device needs to schedule alarms and enforce limits offline. */
  async snapshot(userId: string, since?: number) {
    // Read the version first: a concurrent write then only causes one extra sync.
    const version = await this.version(userId);
    if (since === version) return { version, changed: false as const };

    const settings = await this.settings.get(userId);
    const today = todayIn(settings.timezone);
    const from = addDays(today, -HISTORY_DAYS);

    const [tasks, routines, habits, applications, groups, limits, categories] = await Promise.all([
      this.tasks
        .createQueryBuilder('task')
        .leftJoinAndSelect('task.reminders', 'reminder')
        .leftJoinAndSelect('task.category', 'category')
        .leftJoinAndSelect('task.completions', 'completion', 'completion.localDate >= :from', { from })
        .where('task.userId = :userId AND (task.completedAt IS NULL OR task.date >= :from)', { userId })
        .getMany(),
      this.routines
        .createQueryBuilder('routine')
        .leftJoinAndSelect('routine.items', 'item')
        .leftJoinAndSelect('item.completions', 'completion', 'completion.localDate >= :from', { from })
        .where('routine.userId = :userId', { userId })
        .getMany(),
      this.habits
        .createQueryBuilder('habit')
        .leftJoinAndSelect('habit.records', 'record', 'record.localDate >= :from', { from })
        .where('habit.userId = :userId AND habit.archivedAt IS NULL', { userId })
        .getMany(),
      this.applications.findBy({ userId }),
      this.groups.findBy({ userId }),
      this.limits
        .createQueryBuilder('limit')
        .leftJoinAndSelect('limit.exceptions', 'exception', 'exception.localDate >= :since', { since: addDays(today, -1) })
        .where('limit.userId = :userId', { userId })
        .getMany(),
      this.categories.find({ where: { userId }, order: { name: 'ASC' } }),
    ]);

    return {
      version,
      changed: true as const,
      generatedAt: new Date().toISOString(),
      data: { settings, tasks, routines, habits, applications, groups, limits, categories },
    };
  }

  async acknowledge(userId: string, deviceId: string, version: number) {
    const current = await this.version(userId);
    const { affected } = await this.devices.update(
      { id: deviceId, userId },
      { syncedVersion: Math.min(version, current), lastSyncAt: new Date(), lastSeenAt: new Date() },
    );
    found(affected || null, 'Device');
    return { version: current, upToDate: version >= current };
  }
}
