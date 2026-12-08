import { Injectable, Logger } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { found } from '../../common/ownership';
import { addDays, todayIn } from '../../common/time';
import { insertIfMissing } from '../../database/queries';
import { ParentAlarm } from '../alarms/entities/parent-alarm.entity';
import { alarmBody } from '../alarms/helpers/alarm-text';
import { AppLimit } from '../app-limits/entities/app-limit.entity';
import { AppGroup } from '../applications/entities/app-group.entity';
import { Application } from '../applications/entities/application.entity';
import { Device } from '../devices/entities/device.entity';
import { Habit } from '../habits/entities/habit.entity';
import { ParentalRule } from '../restrictions/entities/parental-rule.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { Routine } from '../routines/entities/routine.entity';
import { SettingsService } from '../settings/settings.service';
import { TaskCategory } from '../tasks/entities/task-category.entity';
import { Task } from '../tasks/entities/task.entity';
import { SyncState } from './entities/sync-state.entity';

const HISTORY_DAYS = 35;
/** How long a ring the phone never confirmed is still worth showing. */
const MISSED_ALARM_MS = 24 * 3_600_000;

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
    @InjectRepository(ParentalRule) private readonly parentalRules: Repository<ParentalRule>,
    @InjectRepository(ParentAlarm) private readonly parentAlarms: Repository<ParentAlarm>,
    private readonly notifications: NotificationsService,
    private readonly settings: SettingsService,
    @InjectDataSource() private readonly database: DataSource,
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
    // MySQL cannot return the written row: the upsert locks it until the read has seen it.
    const version = await this.database.transaction(async (manager) => {
      const states = manager.getRepository(SyncState);
      await states.query(
        `INSERT INTO sync_states (userId, version) VALUES (?, 2)
         ON DUPLICATE KEY UPDATE version = version + 1, updatedAt = CURRENT_TIMESTAMP(3)`,
        [userId],
      );
      return (await states.findOneByOrFail({ userId })).version;
    });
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

    const [tasks, routines, habits, applications, groups, limits, categories, restrictions, alarms] = await Promise.all([
      this.tasks
        .createQueryBuilder('task')
        .leftJoinAndSelect('task.reminders', 'reminder')
        .leftJoinAndSelect('task.category', 'category')
        .leftJoinAndSelect('task.completions', 'completion', 'completion.localDate >= :from', { from })
        .where('task.userId = :userId AND (task.completedAt IS NULL OR task.date >= :from OR task.dueDate >= :from)', { userId })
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
      this.parentalRules.find({ where: { member: { childId: userId } }, order: { appName: 'ASC' } }),
      // Alarms still to ring, and recent ones the phone has not confirmed.
      this.parentAlarms
        .createQueryBuilder('alarm')
        .innerJoin('alarm.member', 'member')
        .leftJoinAndSelect('alarm.task', 'task')
        .leftJoinAndSelect('task.completions', 'completion', 'completion.localDate >= :from', { from })
        .where('member.childId = :userId', { userId })
        .andWhere('(alarm.nextAt IS NOT NULL OR (alarm.lastSentAt >= :missed AND alarm.receivedSends < alarm.sendCount))', {
          missed: new Date(Date.now() - MISSED_ALARM_MS),
        })
        .getMany(),
    ]);

    return {
      version,
      changed: true as const,
      generatedAt: new Date().toISOString(),
      data: {
        settings, tasks, routines, habits, applications, groups, limits, categories, restrictions,
        alarms: alarms.map(({ task, ...alarm }) => ({
          id: alarm.id,
          taskId: alarm.taskId,
          title: alarm.title,
          body: alarmBody({ ...alarm, task }, settings.language),
          nextAt: alarm.nextAt,
          repeatMinutes: alarm.repeatMinutes,
          maxSends: alarm.maxSends,
          sendCount: alarm.sendCount,
          receivedSends: alarm.receivedSends,
        })),
      },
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
