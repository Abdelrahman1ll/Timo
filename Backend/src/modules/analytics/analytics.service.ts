import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, IsNull, Not, Repository } from 'typeorm';
import { assertRange } from '../../common/range.dto';
import { addDays, dateRange, weekdayOf } from '../../common/time';
import { AppLimit } from '../app-limits/entities/app-limit.entity';
import { allowanceFor } from '../app-limits/helpers/limit-rules';
import { FocusSession } from '../focus/entities/focus-session.entity';
import { Habit } from '../habits/entities/habit.entity';
import { habitProgress } from '../habits/helpers/streaks';
import { RemindersService } from '../reminders/reminders.service';
import { SettingsService } from '../settings/settings.service';
import { occurrencesOn, TasksService } from '../tasks/tasks.service';
import { UsageRecord } from '../usage-tracking/entities/usage-record.entity';
import { productivityScore } from './helpers/score';

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectRepository(Habit) private readonly habits: Repository<Habit>,
    @InjectRepository(FocusSession) private readonly focus: Repository<FocusSession>,
    @InjectRepository(UsageRecord) private readonly usage: Repository<UsageRecord>,
    @InjectRepository(AppLimit) private readonly limits: Repository<AppLimit>,
    private readonly settings: SettingsService,
    private readonly tasks: TasksService,
    private readonly reminders: RemindersService,
  ) {}

  /** Per-day metrics for a range, from one round of queries. */
  async report(userId: string, from: string, to: string) {
    assertRange({ from, to }, 93);
    const localDate = Between(from, to);
    const [settings, tasks, habits, sessions, usage] = await Promise.all([
      this.settings.get(userId),
      this.tasks.candidates(userId, from, to),
      this.habits.find({ where: { userId, archivedAt: IsNull() }, relations: { records: true } }),
      this.focus.findBy({ userId, localDate, status: Not('RUNNING') }),
      this.usage.findBy({ userId, localDate }),
    ]);

    const days = dateRange(from, to).map((date) => {
      const occurrences = occurrencesOn(tasks, date);
      const scheduled = habits.filter(
        (h) => h.startDate <= date && (h.frequency === 'WEEKLY' || h.days.includes(weekdayOf(date))),
      );
      const screen = usage.filter((u) => u.localDate === date);
      const metrics = {
        tasksDone: occurrences.filter((t) => t.completed).length,
        tasksTotal: occurrences.length,
        habitsDone: scheduled.filter((h) => habitProgress(h, h.records ?? [], date, settings.weekStartsOn).done).length,
        habitsTotal: scheduled.length,
        focusMinutes: Math.floor(sessions.filter((s) => s.localDate === date).reduce((n, s) => n + s.actualSeconds, 0) / 60),
        focusGoalMinutes: settings.dailyFocusGoalMinutes,
        screenMinutes: screen.length ? Math.round(screen.reduce((n, u) => n + u.durationSec, 0) / 60) : null,
        screenGoalMinutes: settings.dailyScreenGoalMinutes,
      };
      return { date, ...metrics, score: productivityScore(metrics) };
    });

    const scored = days.flatMap((d) => (d.score === null ? [] : [d.score]));
    return {
      days,
      totals: {
        tasksDone: days.reduce((n, d) => n + d.tasksDone, 0),
        tasksTotal: days.reduce((n, d) => n + d.tasksTotal, 0),
        focusMinutes: days.reduce((n, d) => n + d.focusMinutes, 0),
        screenMinutes: days.reduce((n, d) => n + (d.screenMinutes ?? 0), 0),
        averageScore: scored.length ? Math.round(scored.reduce((a, b) => a + b, 0) / scored.length) : null,
      },
    };
  }

  async dashboard(userId: string, date: string) {
    const [week, usage, limits, agenda, upcoming] = await Promise.all([
      this.report(userId, addDays(date, -6), date),
      this.usage.findBy({ userId, localDate: date }),
      this.limits.find({ where: { userId, isEnabled: true }, relations: { application: true, group: { apps: true } } }),
      this.tasks.agenda(userId, date),
      this.reminders.upcoming(userId, date, addDays(date, 1)),
    ]);

    const byApp = new Map<string, { appIdentifier: string; appName: string; durationSec: number }>();
    for (const record of usage) {
      const entry = byApp.get(record.appIdentifier) ?? { appIdentifier: record.appIdentifier, appName: record.appName, durationSec: 0 };
      entry.durationSec += record.durationSec;
      byApp.set(record.appIdentifier, entry);
    }

    const now = new Date().toISOString();
    return {
      date,
      today: week.days[week.days.length - 1],
      topApps: [...byApp.values()].sort((a, b) => b.durationSec - a.durationSec).slice(0, 5),
      limits: limits.flatMap((limit) => {
        const allowance = allowanceFor(limit, date);
        if (allowance === null) return [];
        const identifiers = limit.application ? [limit.application.appIdentifier] : (limit.group?.apps ?? []).map((a) => a.appIdentifier);
        const usedMinutes = Math.floor(identifiers.reduce((n, id) => n + (byApp.get(id)?.durationSec ?? 0), 0) / 60);
        return [
          {
            id: limit.id,
            name: limit.application?.displayName ?? limit.group?.name ?? '',
            allowanceMinutes: allowance,
            usedMinutes,
            remainingMinutes: Math.max(0, allowance - usedMinutes),
          },
        ];
      }),
      tasks: {
        completed: agenda.items.filter((t) => t.completed).length,
        pending: agenda.items.filter((t) => !t.completed).length,
        overdue: agenda.overdue.length,
      },
      upcomingReminders: upcoming.filter((r) => r.fireAt >= now).slice(0, 5),
      week: week.days,
      weekTotals: week.totals,
    };
  }
}
