import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { AuthUser } from '../../common/auth';
import { found } from '../../common/ownership';
import { assertRange } from '../../common/range.dto';
import { addDays } from '../../common/time';
import { Habit } from '../habits/entities/habit.entity';
import { RoutineItem } from '../routines/entities/routine-item.entity';
import { SettingsService } from '../settings/settings.service';
import { SyncService } from '../sync/sync.service';
import { Task } from '../tasks/entities/task.entity';
import { TaskReminder } from './entities/task-reminder.entity';
import { buildReminders, type ReminderSources } from './helpers/schedule';

@Injectable()
export class RemindersService {
  constructor(
    @InjectRepository(Task) private readonly tasks: Repository<Task>,
    @InjectRepository(TaskReminder) private readonly reminders: Repository<TaskReminder>,
    @InjectRepository(RoutineItem) private readonly routineItems: Repository<RoutineItem>,
    @InjectRepository(Habit) private readonly habits: Repository<Habit>,
    private readonly settings: SettingsService,
    private readonly sync: SyncService,
  ) {}

  async upcoming(userId: string, from: string, to: string) {
    assertRange({ from, to }, 31);
    const settings = await this.settings.get(userId);
    if (!settings.notificationsEnabled) return [];
    const [tasks, routineItems, habits] = await Promise.all([
      settings.taskReminders
        ? this.tasks
            .createQueryBuilder('task')
            .innerJoinAndSelect('task.reminders', 'reminder')
            .leftJoinAndSelect('task.completions', 'completion')
            .where('task.userId = :userId AND task.completedAt IS NULL', { userId })
            .getMany()
        : [],
      settings.routineReminders
        ? this.routineItems
            .createQueryBuilder('item')
            .innerJoin('item.routine', 'routine', 'routine.userId = :userId AND routine.isActive = true', { userId })
            .leftJoinAndSelect('item.completions', 'completion', 'completion.localDate BETWEEN :from AND :to', { from, to })
            .getMany()
        : [],
      settings.habitReminders
        ? this.habits
            .createQueryBuilder('habit')
            // A weekly habit counts the whole week the range starts in.
            .leftJoinAndSelect('habit.records', 'record', 'record.localDate BETWEEN :since AND :to', { since: addDays(from, -6), to })
            .where('habit.userId = :userId AND habit.archivedAt IS NULL', { userId })
            .getMany()
        : [],
    ]);
    const sources = { tasks, routineItems, habits } as ReminderSources;
    return buildReminders(sources, settings.timezone, from, to, settings.weekStartsOn);
  }

  async snooze(user: AuthUser, reminderId: string, minutes?: number) {
    const until = new Date(Date.now() + (minutes ?? (await this.settings.get(user.id)).snoozeMinutes) * 60_000);
    return this.setSnooze(user, reminderId, until);
  }

  async setSnooze(user: AuthUser, reminderId: string, snoozedUntil: Date | null) {
    // A reminder belongs to whoever owns its task.
    found((await this.reminders.existsBy({ id: reminderId, task: { userId: user.id } })) || null, 'Reminder');
    await this.reminders.update({ id: reminderId }, { snoozedUntil });
    await this.sync.bump(user.id, user.deviceId);
    return { id: reminderId, snoozedUntil };
  }
}
