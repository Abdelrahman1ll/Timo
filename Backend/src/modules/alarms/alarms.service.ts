import { BadRequestException, ForbiddenException, Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, LessThanOrEqual, Not, IsNull, Repository } from 'typeorm';
import type { AuthUser } from '../../common/auth';
import { found } from '../../common/ownership';
import { todayIn } from '../../common/time';
import { deleteRow, insertIfMissing, insertRow } from '../../database/queries';
import { FamiliesService } from '../families/families.service';
import { Notification } from '../notifications/entities/notification.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { SettingsService } from '../settings/settings.service';
import { SyncService } from '../sync/sync.service';
import { Task } from '../tasks/entities/task.entity';
import type { CreateAlarmDto } from './dto/create-alarm.dto';
import { ParentAlarm } from './entities/parent-alarm.entity';
import { alarmBody, completedSince, taskDone } from './helpers/alarm-text';

const MAX_WAITING = 50;
const MAX_AHEAD_MS = 366 * 86_400_000;
/** A time picked "for now" may arrive slightly in the past. */
const CLOCK_SLACK_MS = 2 * 60_000;
const DEFAULT_REPEATS = 3;

const withTask = { relations: { task: { completions: true } } } as const;

@Injectable()
export class AlarmsService {
  private readonly logger = new Logger(AlarmsService.name);

  constructor(
    @InjectRepository(ParentAlarm) private readonly alarms: Repository<ParentAlarm>,
    @InjectRepository(Task) private readonly tasks: Repository<Task>,
    @InjectRepository(Notification) private readonly history: Repository<Notification>,
    private readonly families: FamiliesService,
    private readonly notifications: NotificationsService,
    private readonly settings: SettingsService,
    private readonly sync: SyncService,
  ) {}

  private view(alarm: ParentAlarm) {
    const { id, title, message, taskId, task, fireAt, nextAt, repeatMinutes, maxSends, sendCount, lastSentAt, receivedAt } = alarm;
    return {
      id,
      title,
      message,
      taskId,
      taskTitle: task?.title ?? null,
      fireAt,
      nextAt,
      repeatMinutes,
      maxSends,
      sendCount,
      lastSentAt,
      /** The child's app confirmed getting the latest ring. */
      received: sendCount > 0 && alarm.receivedSends >= sendCount,
      receivedAt,
      completedAfter: completedSince(task, alarm.firstSentAt),
    };
  }

  async list(parentId: string, childId: string) {
    const { id: memberId } = await this.families.childOf(parentId, childId);
    const rows = await this.alarms.find({ ...withTask, where: { memberId }, order: { createdAt: 'DESC' }, take: 50 });
    return rows.map((alarm) => this.view(alarm));
  }

  private async one(id: string, memberId: string) {
    return found(await this.alarms.findOne({ ...withTask, where: { id, memberId } }), 'Alarm');
  }

  async create(parentId: string, childId: string, dto: CreateAlarmDto) {
    const { id: memberId } = await this.families.childOf(parentId, childId);
    const now = new Date();
    const fireAt = dto.fireAt ? new Date(dto.fireAt) : now;
    const ahead = fireAt.getTime() - now.getTime();
    if (ahead < -CLOCK_SLACK_MS || ahead > MAX_AHEAD_MS) throw new BadRequestException('Choose a time within the coming year');
    if (dto.repeatMinutes && !dto.taskId) throw new BadRequestException('Only an alarm about a task can repeat');
    if (dto.taskId) found((await this.tasks.existsBy({ id: dto.taskId, userId: childId, assignedMemberId: memberId })) || null, 'Task');
    if ((await this.alarms.countBy({ memberId, nextAt: Not(IsNull()) })) >= MAX_WAITING) {
      throw new BadRequestException('Too many alarms are waiting; remove some first');
    }
    const { id } = await insertRow(this.alarms, {
      memberId,
      taskId: dto.taskId ?? null,
      title: dto.title,
      message: dto.message ?? null,
      fireAt,
      nextAt: fireAt,
      repeatMinutes: dto.repeatMinutes ?? null,
      maxSends: dto.repeatMinutes ? 1 + (dto.repeats ?? DEFAULT_REPEATS) : 1,
    });
    if (ahead <= 0) await this.ring(await this.one(id, memberId), childId, now);
    // A later alarm is scheduled on the phone too, so it rings without a connection.
    else await this.sync.bump(childId);
    return this.view(await this.one(id, memberId));
  }

  /** Rings now, whatever was planned and even if the task is already done. */
  async resend(parentId: string, childId: string, id: string) {
    const { id: memberId } = await this.families.childOf(parentId, childId);
    const alarm = await this.one(id, memberId);
    alarm.maxSends = Math.max(alarm.maxSends, alarm.sendCount + 1);
    await this.ring(alarm, childId, new Date(), true);
    return this.view(await this.one(id, memberId));
  }

  async remove(parentId: string, childId: string, id: string) {
    const { id: memberId } = await this.families.childOf(parentId, childId);
    await deleteRow(this.alarms, { id, memberId }, 'Alarm');
    await this.sync.bump(childId);
  }

  /** The child's connected phone confirms it got a ring. */
  async received(child: AuthUser, id: string, send: number) {
    const member = await this.families.memberByChild(child.id);
    if (!member || member.deviceId !== child.deviceId) throw new ForbiddenException('Only the connected device of a child confirms alarms');
    const alarm = found(await this.alarms.findOneBy({ id, memberId: member.id }), 'Alarm');
    const count = send + 1;
    if (count > alarm.maxSends) throw new BadRequestException('This alarm has no such ring');
    const { affected } = await this.alarms.update({ id, receivedSends: LessThan(count) }, { receivedSends: count, receivedAt: new Date() });
    if (!affected) return;
    const parent = await this.families.parentOf(member.id);
    if (parent) await this.notifications.pushToUser(parent.parentId, { data: { type: 'FAMILY' } });
    await this.sync.bump(child.id, child.deviceId);
  }

  /** Returns the number of alarms rung. One failure does not stop the others. */
  async dispatchDue(now: Date): Promise<number> {
    const due = await this.alarms.find({
      relations: { task: { completions: true }, member: true },
      where: { nextAt: LessThanOrEqual(now) },
      order: { nextAt: 'ASC' },
      take: 200,
    });
    let rung = 0;
    for (const alarm of due) {
      try {
        if (await this.ring(alarm, alarm.member!.childId, now)) rung++;
      } catch (error) {
        this.logger.warn(`Alarm ${alarm.id} failed: ${(error as Error).message}`);
      }
    }
    return rung;
  }

  private async ring(alarm: ParentAlarm, childId: string, now: Date, forced = false): Promise<boolean> {
    const { language, timezone } = await this.settings.get(childId);
    const { id, sendCount: send } = alarm;
    if (!forced && taskDone(alarm.task, timezone, now)) {
      await this.alarms.update({ id }, { nextAt: null });
      await this.sync.bump(childId);
      return false;
    }
    const again = alarm.repeatMinutes && send + 1 < alarm.maxSends;
    // One conditional statement claims the ring, even with several servers.
    const { affected } = await this.alarms.update(
      { id, sendCount: send },
      {
        sendCount: send + 1,
        maxSends: alarm.maxSends,
        firstSentAt: alarm.firstSentAt ?? now,
        lastSentAt: now,
        nextAt: again ? new Date(now.getTime() + alarm.repeatMinutes! * 60_000) : null,
      },
    );
    if (!affected) return false;

    const key = `alarm:${id}:${send}`;
    const message = { title: alarm.title, body: alarmBody(alarm, language) };
    const data = { type: 'ALARM', key, sourceId: id };
    // The app reports the ring under the same key, so history shows one entry.
    const dedupeKey = `${key}:${todayIn(timezone, now)}`;
    await insertIfMissing(this.history, { userId: childId, dedupeKey, type: 'ALARM', ...message, data });
    const entry = await this.history.findOneByOrFail({ userId: childId, dedupeKey });
    await this.sync.bump(childId);
    await this.notifications.pushToUser(
      childId,
      {
        ...message,
        data,
        // A parent's alarm sounds even when the child muted their own reminders.
        reminder: { tag: `plan:${key}`, channelId: 'alarms-s1v1', categoryId: 'timo.alarm', sound: true },
      },
      { notificationId: entry.id },
    );
    return true;
  }
}
