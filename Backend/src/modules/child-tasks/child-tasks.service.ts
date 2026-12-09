import { Injectable, Logger } from '@nestjs/common';
import type { AuthUser } from '../../common/auth';
import { FamiliesService } from '../families/families.service';
import { NotificationsService } from '../notifications/notifications.service';
import { SettingsService } from '../settings/settings.service';
import { TasksService } from '../tasks/tasks.service';
import type { CreateChildTaskDto, UpdateChildTaskDto } from './dto/child-task.dto';
import { summarize, taskStatus } from './helpers/progress';
import { TtsService } from '../notifications/helpers/tts.service';

/** How far back finished tasks still count towards the child's progress. */
const HISTORY_DAYS = 30;

@Injectable()
export class ChildTasksService {
  private readonly logger = new Logger(ChildTasksService.name);

  constructor(
    private readonly families: FamiliesService,
    private readonly tasks: TasksService,
    private readonly settings: SettingsService,
    private readonly notifications: NotificationsService,
    private readonly tts: TtsService,
  ) {}

  /** The parent's dashboard for one child's assigned tasks. */
  async overview(parentId: string, childId: string) {
    const member = await this.families.childOf(parentId, childId);
    const { timezone } = await this.settings.get(childId);
    const now = new Date();
    const rows = await this.tasks.assigned(childId, member.id, new Date(now.getTime() - HISTORY_DAYS * 86_400_000));
    const tasks = rows.map((task) => ({
      id: task.id,
      title: task.title,
      description: task.description,
      date: task.date,
      dueDate: task.dueDate,
      startTime: task.startTime,
      dueTime: task.dueTime,
      priority: task.priority,
      recurrence: task.recurrence,
      recurrenceDays: task.recurrenceDays,
      recurrenceEnd: task.recurrenceEnd,
      reminders: task.reminders.map(({ id, offsetMinutes, isAlarm }) => ({ id, offsetMinutes, isAlarm })),
      completedAt: task.completedAt,
      status: taskStatus(task, timezone, now),
    }));
    return { childName: member.child!.name, summary: summarize(tasks.map((task) => task.status)), tasks };
  }

  /** The child's account as the task owner, with the parent's session and no origin device. */
  private async acting(parent: AuthUser, childId: string) {
    const member = await this.families.childOf(parent.id, childId);
    return { member, child: { id: childId, sessionId: parent.sessionId, deviceId: null } };
  }

  async create(parent: AuthUser, childId: string, dto: CreateChildTaskDto) {
    const { member, child } = await this.acting(parent, childId);
    const task = await this.tasks.create(child, dto, member.id);
    await this.announce(childId, task);
    return task;
  }

  async update(parent: AuthUser, childId: string, taskId: string, dto: UpdateChildTaskDto) {
    const { member, child } = await this.acting(parent, childId);
    return this.tasks.update(child, taskId, dto, member.id);
  }

  async remove(parent: AuthUser, childId: string, taskId: string) {
    const { member, child } = await this.acting(parent, childId);
    await this.tasks.remove(child, taskId, member.id);
  }

  /** A visible message; the task itself reaches the phone through sync. */
  private async announce(childId: string, task: { id: string; title: string }) {
    try {
      const { language } = await this.settings.get(childId);
      const speech = await this.tts.speechReference(task.title, language === 'ar' ? 'ar' : 'en');
      await this.notifications.pushToUser(childId, {
        title: language === 'ar' ? 'مهمة جديدة من ولي أمرك' : 'New task from your parent',
        body: task.title,
        data: { type: 'SYNC', speechText: task.title, speechUrl: speech?.url ?? '' },
      });
    } catch (error) {
      this.logger.warn(`Announcing task ${task.id} failed: ${(error as Error).message}`);
    }
  }
}
