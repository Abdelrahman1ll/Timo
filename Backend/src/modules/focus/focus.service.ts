import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Not, Repository } from 'typeorm';
import type { AuthUser } from '../../common/auth';
import { found } from '../../common/ownership';
import { assertRange } from '../../common/range.dto';
import { addDays, dateRange } from '../../common/time';
import { deleteRow, upsertRow } from '../../database/queries';
import { SettingsService } from '../settings/settings.service';
import { SyncService } from '../sync/sync.service';
import { Task } from '../tasks/entities/task.entity';
import type { SaveSessionDto } from './dto/save-session.dto';
import { FocusSession } from './entities/focus-session.entity';

const minutes = (seconds: number) => Math.floor(seconds / 60);

@Injectable()
export class FocusService {
  constructor(
    @InjectRepository(FocusSession) private readonly sessions: Repository<FocusSession>,
    @InjectRepository(Task) private readonly tasks: Repository<Task>,
    private readonly settings: SettingsService,
    private readonly sync: SyncService,
  ) {}

  /** Idempotent upsert keyed by the device-generated id. A finished session never reopens. */
  async save(user: AuthUser, clientId: string, dto: SaveSessionDto) {
    if (dto.taskId) found((await this.tasks.existsBy({ id: dto.taskId, userId: user.id })) || null, 'Task');
    const key = { userId: user.id, clientId };
    const existing = await this.sessions.findOneBy(key);
    if (existing && existing.status !== 'RUNNING' && dto.status === 'RUNNING') return existing;
    const row = { ...dto, ...key, startedAt: new Date(dto.startedAt), endedAt: dto.endedAt ? new Date(dto.endedAt) : null };
    await upsertRow(this.sessions, row, ['userId', 'clientId']);
    const session = await this.sessions.findOneByOrFail(key);
    await this.sync.bump(user.id, user.deviceId);
    return session;
  }

  list(userId: string, from: string, to: string) {
    assertRange({ from, to });
    return this.sessions.find({ where: { userId, localDate: Between(from, to) }, order: { startedAt: 'DESC' } });
  }

  remove(userId: string, clientId: string) {
    return deleteRow(this.sessions, { userId, clientId }, 'Session');
  }

  async stats(userId: string, date: string) {
    const [settings, sessions] = await Promise.all([
      this.settings.get(userId),
      this.sessions.findBy({ userId, status: Not('RUNNING'), localDate: Between(addDays(date, -89), date) }),
    ]);
    const perDay = new Map<string, number>();
    for (const s of sessions) perDay.set(s.localDate, (perDay.get(s.localDate) ?? 0) + s.actualSeconds);
    const goal = settings.dailyFocusGoalMinutes;
    const met = (day: string) => minutes(perDay.get(day) ?? 0) >= goal;
    // Today still counts toward the streak only once its goal is reached.
    let streak = 0;
    for (let day = met(date) ? date : addDays(date, -1); met(day); day = addDays(day, -1)) streak++;
    const week = dateRange(addDays(date, -6), date).map((day) => ({ date: day, minutes: minutes(perDay.get(day) ?? 0) }));
    return {
      todayMinutes: minutes(perDay.get(date) ?? 0),
      goalMinutes: goal,
      goalStreak: streak,
      completedSessions: sessions.filter((s) => s.status === 'COMPLETED').length,
      totalMinutes: minutes(sessions.reduce((sum, s) => sum + s.actualSeconds, 0)),
      week,
    };
  }
}
