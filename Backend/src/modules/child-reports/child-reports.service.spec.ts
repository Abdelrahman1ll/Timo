import { BadRequestException } from '@nestjs/common';
import { build, stub } from '../../../test/support/mocks';
import { todayIn } from '../../common/time';
import { ParentAlarm } from '../alarms/entities/parent-alarm.entity';
import { ChildTasksService } from '../child-tasks/child-tasks.service';
import { FamiliesService } from '../families/families.service';
import { NotificationsService } from '../notifications/notifications.service';
import { ParentalRule } from '../restrictions/entities/parental-rule.entity';
import { SettingsService } from '../settings/settings.service';
import { TasksService } from '../tasks/tasks.service';
import { UsageRecord } from '../usage-tracking/entities/usage-record.entity';
import { ChildReportsService } from './child-reports.service';

describe('ChildReportsService', () => {
  const today = todayIn('UTC');
  const member = {
    id: 'm1', childId: 'c1', deviceId: 'd1', createdAt: new Date(), child: { name: 'Omar' },
    device: { name: 'Phone', platform: 'ANDROID', lastSeenAt: new Date(), lastSyncAt: null, capabilities: null },
  };
  const families = { members: jest.fn(async () => [member]), childOf: jest.fn(async () => member) };
  const tasks = { candidates: jest.fn(async () => []) };
  const setup = () =>
    build(ChildReportsService, [UsageRecord, ParentalRule, ParentAlarm], [
      stub(FamiliesService, families),
      stub(ChildTasksService, { overview: jest.fn(async () => ({ summary: { completed: 1, pending: 0, overdue: 0, percentage: 100 } })) }),
      stub(TasksService, tasks),
      stub(SettingsService, { get: jest.fn(async () => ({ timezone: 'UTC' })) }),
      stub(NotificationsService, { isOnline: jest.fn(async () => true) }),
    ]);

  beforeEach(() => jest.clearAllMocks());

  it('sums up each child', async () => {
    const { subject, repo } = await setup();
    repo(UsageRecord).findBy.mockResolvedValue([{ localDate: today, appIdentifier: 'a', appName: 'A', durationSec: 600, launchCount: 3 }]);
    repo(ParentAlarm).findBy.mockResolvedValue([{ nextAt: null, sendCount: 1, receivedSends: 0 }]);
    const { children } = await subject.dashboard('p1');
    expect(children[0]).toMatchObject({
      id: 'c1', screenSec: 600, protectionActive: false, device: { online: true }, tasks: { percentage: 100 },
      deviceUsageLimit: { enabled: false, dailyMinutes: null, usedSec: 600, remainingSec: null, expired: false, enforcement: 'DISABLED' },
      alarms: { waiting: 0, unconfirmed: 1 }, topApps: [{ appName: 'A', launches: 3 }],
    });
  });

  it('returns the daily whole-phone allowance, usage, expiry and enforcement state', async () => {
    const { subject, repo } = await setup();
    repo(UsageRecord).findBy.mockResolvedValue([{ localDate: today, appIdentifier: 'a', appName: 'A', durationSec: 7200, launchCount: 1 }]);
    repo(ParentalRule).findBy.mockResolvedValue([{
      id: 'r1', appIdentifier: '*', appName: '', blocked: false, dailyMinutes: 120, dayOverrides: null,
      blockWindows: null, updatedAt: new Date(),
    }]);
    const { children } = await subject.dashboard('p1');
    expect(children[0].deviceUsageLimit).toEqual({
      enabled: true, dailyMinutes: 120, usedSec: 7200, remainingSec: 0, expired: true, enforcement: 'UNAVAILABLE',
    });
  });

  it('reads nothing from before the child connected', async () => {
    const { subject, repo } = await setup();
    const report = await subject.report('p1', 'c1', { from: '2000-01-01', to: '2000-01-31' });
    expect(repo(UsageRecord).findBy).not.toHaveBeenCalled();
    expect(tasks.candidates).not.toHaveBeenCalled();
    expect(report.totals).toMatchObject({ screenSec: 0, averageSec: null });
    expect(report.days).toHaveLength(31);
  });

  it('limits the period', async () => {
    const { subject } = await setup();
    await expect(subject.report('p1', 'c1', { from: '2026-01-01', to: '2026-12-31' })).rejects.toThrow(BadRequestException);
  });
});
