import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { todayIn } from '../../../common/time';
import { insertIfMissing } from '../../../database/queries';
import { FamiliesService } from '../../families/families.service';
import { Notification } from '../../notifications/entities/notification.entity';
import { NotificationsService } from '../../notifications/notifications.service';
import { SettingsService } from '../../settings/settings.service';
import { TtsService } from '../../notifications/helpers/tts.service';

export function completedMessage(language: string, childName: string, title: string) {
  return language === 'ar'
    ? { title: 'مهمة مكتملة', body: `${childName} أنهى: ${title}` }
    : { title: 'Task completed', body: `${childName} finished: ${title}` };
}

/** Tells a parent that their child finished a task they assigned. */
@Injectable()
export class CompletionNotifier {
  private readonly logger = new Logger(CompletionNotifier.name);

  constructor(
    @InjectRepository(Notification) private readonly history: Repository<Notification>,
    private readonly families: FamiliesService,
    private readonly notifications: NotificationsService,
    private readonly settings: SettingsService,
    private readonly tts: TtsService,
  ) {}

  /** Never fails the completion it reports. */
  async completed(memberId: string, task: { id: string; title: string }, occurrence: string | null) {
    try {
      const member = await this.families.parentOf(memberId);
      if (!member) return;
      const { parentId, childId, childName } = member;
      const { language, timezone } = await this.settings.get(parentId);
      const day = occurrence ?? todayIn(timezone);
      const dedupeKey = `family-task:${task.id}:${day}`;
      // The key doubles as the notification identifier, so push and socket show it once.
      const data = { type: 'FAMILY_TASK', key: dedupeKey, childId, sourceId: task.id };
      const message = completedMessage(language, childName, task.title);
      const speech = await this.tts.speechReference(message.body, language === 'ar' ? 'ar' : 'en');
      const speechData = { speechText: message.body, speechUrl: speech?.url ?? '' };
      // Ticking a task off, undoing it and ticking it again tells the parent once a day.
      if (await this.history.existsBy({ userId: parentId, dedupeKey })) {
        await this.notifications.pushToUser(parentId, { data: { type: 'FAMILY' } });
        return;
      }
      await insertIfMissing(this.history, { userId: parentId, dedupeKey, type: 'TASK', ...message, data });
      const { id } = await this.history.findOneByOrFail({ userId: parentId, dedupeKey });
      await this.notifications.pushToUser(
        parentId,
        { ...message, data: { ...data, ...speechData }, reminder: { tag: dedupeKey, channelId: 'reminders-s1v1', categoryId: 'timo.family', sound: true } },
        { notificationId: id },
      );
    } catch (error) {
      this.logger.warn(`Telling the parent about task ${task.id} failed: ${(error as Error).message}`);
    }
  }
}
