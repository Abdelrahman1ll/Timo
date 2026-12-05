import { BadRequestException } from '@nestjs/common';
import { build, stub } from '../../../test/support/mocks';
import { AppLimit } from '../app-limits/entities/app-limit.entity';
import { FocusSession } from '../focus/entities/focus-session.entity';
import { Habit } from '../habits/entities/habit.entity';
import { RemindersService } from '../reminders/reminders.service';
import { SettingsService } from '../settings/settings.service';
import { TasksService } from '../tasks/tasks.service';
import { UsageRecord } from '../usage-tracking/entities/usage-record.entity';
import { AnalyticsService } from './analytics.service';

describe('AnalyticsService', () => {
  const setup = () =>
    build(AnalyticsService, [Habit, FocusSession, UsageRecord, AppLimit], [
      stub(SettingsService, { get: jest.fn(async () => ({ weekStartsOn: 1, dailyFocusGoalMinutes: 60, dailyScreenGoalMinutes: 60 })) }),
      stub(TasksService, { candidates: jest.fn(async () => []) }),
      stub(RemindersService, {}),
    ]);

  it('limits the length of a report', async () => {
    const { subject } = await setup();
    await expect(subject.report('u1', '2026-01-01', '2026-12-31')).rejects.toThrow(BadRequestException);
  });

  it('gives no score to a day with nothing to measure', async () => {
    const { subject } = await setup();
    const report = await subject.report('u1', '2026-12-05', '2026-12-05');
    expect(report.days).toMatchObject([{ score: null, screenMinutes: null }]);
    expect(report.totals.averageScore).toBeNull();
  });
});
