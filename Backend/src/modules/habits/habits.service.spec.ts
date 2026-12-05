import { NotFoundException } from '@nestjs/common';
import { build, stub, user } from '../../../test/support/mocks';
import { SettingsService } from '../settings/settings.service';
import { SyncService } from '../sync/sync.service';
import { HabitRecord } from './entities/habit-record.entity';
import { Habit } from './entities/habit.entity';
import { HabitsService } from './habits.service';

describe('HabitsService', () => {
  const setup = () =>
    build(HabitsService, [Habit, HabitRecord], [
      stub(SettingsService, { get: jest.fn(async () => ({ weekStartsOn: 1 })) }),
      stub(SyncService, { bump: jest.fn() }),
    ]);

  it('clears a day recorded as zero', async () => {
    const { subject, repo } = await setup();
    await subject.record(user, 'h1', '2026-12-05', 0);
    expect(repo(HabitRecord).delete).toHaveBeenCalledWith({ habitId: 'h1', localDate: '2026-12-05' });
  });

  it('archives instead of deleting', async () => {
    const { subject, repo } = await setup();
    repo(Habit).findOneBy.mockResolvedValue({ id: 'h1' });
    await subject.update(user, 'h1', { archived: true });
    expect(repo(Habit).update).toHaveBeenCalledWith({ id: 'h1', userId: 'u1' }, { archivedAt: expect.any(Date) });
  });

  it('answers 404 for statistics of a missing habit', async () => {
    const { subject } = await setup();
    await expect(subject.stats('u1', 'h9', '2026-12-05')).rejects.toThrow(NotFoundException);
  });
});
