import { NotFoundException } from '@nestjs/common';
import { build, stub, user } from '../../../test/support/mocks';
import { Habit } from '../habits/entities/habit.entity';
import { RoutineItem } from '../routines/entities/routine-item.entity';
import { SettingsService } from '../settings/settings.service';
import { SyncService } from '../sync/sync.service';
import { Task } from '../tasks/entities/task.entity';
import { TaskReminder } from './entities/task-reminder.entity';
import { RemindersService } from './reminders.service';

describe('RemindersService', () => {
  const settings = { get: jest.fn() };
  const setup = () =>
    build(RemindersService, [Task, TaskReminder, RoutineItem, Habit], [
      stub(SettingsService, settings),
      stub(SyncService, { bump: jest.fn() }),
    ]);

  it('lists nothing while notifications are switched off', async () => {
    settings.get.mockResolvedValue({ notificationsEnabled: false });
    const { subject, repo } = await setup();
    await expect(subject.upcoming('u1', '2026-12-01', '2026-12-02')).resolves.toEqual([]);
    expect(repo(Task).createQueryBuilder).not.toHaveBeenCalled();
  });

  it('snoozes by the preferred length', async () => {
    settings.get.mockResolvedValue({ snoozeMinutes: 10 });
    const { subject } = await setup();
    const before = Date.now();
    const { snoozedUntil } = await subject.snooze(user, 'r1');
    expect(snoozedUntil!.getTime() - before).toBeGreaterThanOrEqual(600_000);
  });

  it('cannot snooze a reminder of someone else', async () => {
    const { subject, repo } = await setup();
    repo(TaskReminder).existsBy.mockResolvedValue(false);
    await expect(subject.setSnooze(user, 'r9', null)).rejects.toThrow(NotFoundException);
    expect(repo(TaskReminder).update).not.toHaveBeenCalled();
  });
});
