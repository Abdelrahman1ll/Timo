import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { addDays, todayIn } from '../../../common/time';
import { insertIfMissing } from '../../../database/queries';
import { Device } from '../../devices/entities/device.entity';
import { Notification } from '../../notifications/entities/notification.entity';
import { NotificationsService } from '../../notifications/notifications.service';
import { SettingsService } from '../../settings/settings.service';
import { RemindersService } from '../reminders.service';
import type { UpcomingReminder } from './schedule';

/** How late a reminder may still be sent, so a short outage or restart does not lose it. */
const GRACE_MS = 10 * 60_000;

// The same wording the app uses for its own alarms.
const BODIES = {
  en: { task: 'Starts at {time}', now: 'It\u2019s time', routine: 'In your routine at {time}', habit: 'Keep your streak going' },
  ar: { task: 'تبدأ الساعة {time}', now: 'حان الوقت', routine: 'ضمن روتينك الساعة {time}', habit: 'حافظ على سلسلتك' },
};

export function reminderBody(reminder: UpcomingReminder, language: string): string {
  const texts = language === 'ar' ? BODIES.ar : BODIES.en;
  if (reminder.type === 'HABIT') return texts.habit;
  if (reminder.type === 'ROUTINE') return texts.routine.replace('{time}', reminder.time);
  return reminder.offsetMinutes ? texts.task.replace('{time}', reminder.time) : texts.now;
}

/**
 * The server's side of reminders: when one falls due it is pushed to the user's
 * devices, so it arrives even if the app is closed or has not synced the change.
 */
@Injectable()
export class ReminderDispatcher {
  private readonly logger = new Logger(ReminderDispatcher.name);
  private running = false;

  constructor(
    @InjectRepository(Device) private readonly devices: Repository<Device>,
    @InjectRepository(Notification) private readonly history: Repository<Notification>,
    private readonly settings: SettingsService,
    private readonly reminders: RemindersService,
    private readonly notifications: NotificationsService,
  ) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async tick() {
    if (this.running) return;
    this.running = true;
    try {
      await this.dispatch(new Date());
    } catch (error) {
      this.logger.error(`Reminder dispatch failed: ${(error as Error).message}`);
    } finally {
      this.running = false;
    }
  }

  /** Returns the number of reminders sent. One user's failure does not stop the others. */
  async dispatch(now: Date): Promise<number> {
    const owners: { userId: string }[] = await this.devices
      .createQueryBuilder('device')
      .select('DISTINCT device.userId', 'userId')
      .where('device.pushToken IS NOT NULL')
      .getRawMany();
    let sent = 0;
    for (const { userId } of owners) {
      try {
        sent += await this.dispatchUser(userId, now);
      } catch (error) {
        this.logger.warn(`Reminders for user ${userId} failed: ${(error as Error).message}`);
      }
    }
    return sent;
  }

  private async dispatchUser(userId: string, now: Date): Promise<number> {
    const settings = await this.settings.get(userId);
    const today = todayIn(settings.timezone, now);
    const upcoming = await this.reminders.upcoming(userId, addDays(today, -1), today);
    const due = upcoming.filter((r) => {
      const age = now.getTime() - Date.parse(r.fireAt);
      return age >= 0 && age <= GRACE_MS;
    });

    let sent = 0;
    for (const reminder of due) {
      const fireAt = new Date(reminder.fireAt);
      const body = reminderBody(reminder, settings.language);
      const data = { key: reminder.key, type: reminder.type, sourceId: reminder.sourceId, reminderId: reminder.reminderId ?? '' };
      // The app reports its local alarm under the same key, so history shows one entry.
      const dedupeKey = `${reminder.key}:${todayIn(settings.timezone, fireAt)}`;
      await insertIfMissing(this.history, { userId, dedupeKey, type: reminder.type, title: reminder.title, body, data });
      const { id } = await this.history.findOneByOrFail({ userId, dedupeKey });
      // One conditional statement claims it, even with several servers. Snoozing again
      // gives the same key a later time, which may then be sent again.
      const { affected } = await this.history
        .createQueryBuilder()
        .update()
        .set({ pushedAt: now })
        .where('id = :id AND ("pushedAt" IS NULL OR "pushedAt" < :fireAt)', { id, fireAt })
        .execute();
      if (!affected) continue;
      await this.notifications.pushToUser(
        userId,
        {
          title: reminder.title,
          body,
          data,
          reminder: {
            // The identifier of the app's local notification: one replaces the other on screen.
            tag: `plan:${reminder.key}`,
            channelId: `${reminder.isAlarm ? 'alarms' : 'reminders'}-s${Number(settings.soundEnabled)}v${Number(settings.vibrationEnabled)}`,
            categoryId: 'timo.reminder',
            sound: settings.soundEnabled,
          },
        },
        { notificationId: id },
      );
      sent++;
    }
    return sent;
  }
}
