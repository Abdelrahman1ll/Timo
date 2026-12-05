import { build, stub } from '../../../test/support/mocks';
import { ParentAlarm } from '../alarms/entities/parent-alarm.entity';
import { AppLimit } from '../app-limits/entities/app-limit.entity';
import { AppGroup } from '../applications/entities/app-group.entity';
import { Application } from '../applications/entities/application.entity';
import { Device } from '../devices/entities/device.entity';
import { Habit } from '../habits/entities/habit.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { Routine } from '../routines/entities/routine.entity';
import { SettingsService } from '../settings/settings.service';
import { TaskCategory } from '../tasks/entities/task-category.entity';
import { Task } from '../tasks/entities/task.entity';
import { ParentalRule } from '../restrictions/entities/parental-rule.entity';
import { SyncState } from './entities/sync-state.entity';
import { SyncService } from './sync.service';

describe('SyncService', () => {
  const notifications = { pushToUser: jest.fn(async () => 0) };
  const setup = () =>
    build(SyncService, [SyncState, Device, Task, TaskCategory, Routine, Habit, Application, AppGroup, AppLimit, ParentalRule, ParentAlarm], [
      stub(NotificationsService, notifications),
      stub(SettingsService, { get: jest.fn(async () => ({ timezone: 'UTC' })) }),
    ]);
  beforeEach(() => jest.clearAllMocks());

  it('bumps the version and silently pushes the other devices', async () => {
    const { subject, repo } = await setup();
    repo(SyncState).findOneByOrFail.mockResolvedValue({ version: 5 });
    await expect(subject.bump('u1', 'd1')).resolves.toBe(5);
    expect(repo(SyncState).query).toHaveBeenCalledWith(expect.stringContaining('ON DUPLICATE KEY UPDATE'), ['u1']);
    expect(notifications.pushToUser).toHaveBeenCalledWith('u1', { data: { type: 'SYNC', version: '5' } }, { exceptDeviceId: 'd1' });
  });

  it('answers an up-to-date device without loading anything', async () => {
    const { subject, repo } = await setup();
    repo(SyncState).findOneBy.mockResolvedValue({ version: 7 });
    await expect(subject.snapshot('u1', 7)).resolves.toEqual({ version: 7, changed: false });
    expect(repo(Task).createQueryBuilder).not.toHaveBeenCalled();
  });

  it('sends everything when the device is behind', async () => {
    const { subject, repo } = await setup();
    repo(SyncState).findOneBy.mockResolvedValue({ version: 7 });
    await expect(subject.snapshot('u1', 6)).resolves.toMatchObject({ changed: true, data: { tasks: [], limits: [], alarms: [] } });
  });
});
