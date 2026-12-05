import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { build, stub, user } from '../../../test/support/mocks';
import { FamiliesService } from '../families/families.service';
import { Notification } from '../notifications/entities/notification.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { SettingsService } from '../settings/settings.service';
import { SyncService } from '../sync/sync.service';
import { Task } from '../tasks/entities/task.entity';
import { AlarmsService } from './alarms.service';
import { ParentAlarm } from './entities/parent-alarm.entity';

describe('AlarmsService', () => {
  const families = { childOf: jest.fn(), memberByChild: jest.fn(), parentOf: jest.fn() };
  const notifications = { pushToUser: jest.fn() };
  const sync = { bump: jest.fn() };
  const setup = () =>
    build(AlarmsService, [ParentAlarm, Task, Notification], [
      stub(FamiliesService, families),
      stub(NotificationsService, notifications),
      stub(SettingsService, { get: jest.fn(async () => ({ language: 'en', timezone: 'UTC' })) }),
      stub(SyncService, sync),
    ]);
  const alarm = { id: 'a1', title: 'Dinner', message: null, sendCount: 0, maxSends: 3, receivedSends: 0, repeatMinutes: 10, firstSentAt: null, task: null, member: { childId: 'c1' } };

  beforeEach(() => {
    jest.clearAllMocks();
    families.childOf.mockResolvedValue({ id: 'm1' });
    families.memberByChild.mockResolvedValue({ id: 'm1', deviceId: 'd1' });
    families.parentOf.mockResolvedValue({ parentId: 'p1' });
  });

  it('refuses a past time, a repeat without a task and a task that was not assigned', async () => {
    const { subject, repo } = await setup();
    await expect(subject.create('p1', 'c1', { title: 'x', fireAt: '2000-01-01T00:00:00Z' })).rejects.toThrow(BadRequestException);
    await expect(subject.create('p1', 'c1', { title: 'x', repeatMinutes: 10 })).rejects.toThrow(BadRequestException);
    repo(Task).existsBy.mockResolvedValue(false);
    await expect(subject.create('p1', 'c1', { title: 'x', taskId: 't9' })).rejects.toThrow(NotFoundException);
    expect(repo(ParentAlarm).insert).not.toHaveBeenCalled();
  });

  it('rings an alarm without a time at once', async () => {
    const { subject, repo } = await setup();
    repo(ParentAlarm).findOne.mockResolvedValue({ ...alarm, repeatMinutes: null, maxSends: 1 });
    await subject.create('p1', 'c1', { title: 'Dinner' });
    expect(repo(ParentAlarm).update).toHaveBeenCalledWith({ id: 'a1', sendCount: 0 }, expect.objectContaining({ sendCount: 1, nextAt: null }));
    expect(notifications.pushToUser).toHaveBeenCalledWith(
      'c1',
      expect.objectContaining({ title: 'Dinner', data: { type: 'ALARM', key: 'alarm:a1:0', sourceId: 'a1' } }),
      { notificationId: 'new' },
    );
  });

  it('only schedules a later one', async () => {
    const { subject, repo } = await setup();
    repo(ParentAlarm).findOne.mockResolvedValue(alarm);
    await subject.create('p1', 'c1', { title: 'x', fireAt: new Date(Date.now() + 3_600_000).toISOString() });
    expect(notifications.pushToUser).not.toHaveBeenCalled();
    expect(sync.bump).toHaveBeenCalledWith('c1');
  });

  it('plans the next ring while the task is open and stops once it is done', async () => {
    const { subject, repo } = await setup();
    const open = { recurrence: 'NONE', completedAt: null, title: 'T', completions: [] };
    const now = new Date('2026-12-05T10:00:00Z');
    repo(ParentAlarm).find.mockResolvedValue([{ ...alarm, task: open }]);
    await expect(subject.dispatchDue(now)).resolves.toBe(1);
    expect(repo(ParentAlarm).update.mock.calls[0][1]).toMatchObject({ nextAt: new Date('2026-12-05T10:10:00Z') });
    notifications.pushToUser.mockClear();
    repo(ParentAlarm).find.mockResolvedValue([{ ...alarm, task: { ...open, completedAt: now } }]);
    await expect(subject.dispatchDue(now)).resolves.toBe(0);
    expect(repo(ParentAlarm).update).toHaveBeenLastCalledWith({ id: 'a1' }, { nextAt: null });
    expect(notifications.pushToUser).not.toHaveBeenCalled();
  });

  it('leaves a ring another server claimed', async () => {
    const { subject, repo } = await setup();
    repo(ParentAlarm).find.mockResolvedValue([alarm]);
    repo(ParentAlarm).update.mockResolvedValue({ affected: 0 });
    await expect(subject.dispatchDue(new Date())).resolves.toBe(0);
    expect(notifications.pushToUser).not.toHaveBeenCalled();
  });

  it('resends past the planned number of rings', async () => {
    const { subject, repo } = await setup();
    repo(ParentAlarm).findOne.mockResolvedValue({ ...alarm, sendCount: 3 });
    await subject.resend('p1', 'c1', 'a1');
    expect(repo(ParentAlarm).update.mock.calls[0][1]).toMatchObject({ sendCount: 4, maxSends: 4, nextAt: null });
  });

  it('takes a confirmation only from the connected device', async () => {
    const { subject, repo } = await setup();
    await expect(subject.received({ ...user, deviceId: 'other' }, 'a1', 0)).rejects.toThrow(ForbiddenException);
    repo(ParentAlarm).findOneBy.mockResolvedValue(alarm);
    await expect(subject.received(user, 'a1', 3)).rejects.toThrow(BadRequestException);
    await subject.received(user, 'a1', 0);
    expect(notifications.pushToUser).toHaveBeenCalledWith('p1', { data: { type: 'FAMILY' } });
  });
});
