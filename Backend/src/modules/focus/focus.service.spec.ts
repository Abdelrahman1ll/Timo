import { build, stub, user } from '../../../test/support/mocks';
import { SettingsService } from '../settings/settings.service';
import { SyncService } from '../sync/sync.service';
import { Task } from '../tasks/entities/task.entity';
import { FocusSession } from './entities/focus-session.entity';
import { FocusService } from './focus.service';

describe('FocusService', () => {
  const setup = () =>
    build(FocusService, [FocusSession, Task], [
      stub(SettingsService, { get: jest.fn(async () => ({ dailyFocusGoalMinutes: 20 })) }),
      stub(SyncService, { bump: jest.fn() }),
    ]);

  it('never reopens a finished session', async () => {
    const { subject, repo } = await setup();
    repo(FocusSession).findOneBy.mockResolvedValue({ status: 'COMPLETED' });
    const dto = { plannedMinutes: 25, status: 'RUNNING' as const, startedAt: '2026-12-05T08:00:00Z', localDate: '2026-12-05' };
    await expect(subject.save(user, 'c1', dto)).resolves.toEqual({ status: 'COMPLETED' });
    expect(repo(FocusSession).createQueryBuilder).not.toHaveBeenCalled();
  });

  it('counts a streak of days that met the goal', async () => {
    const { subject, repo } = await setup();
    const day = (localDate: string) => ({ localDate, actualSeconds: 1500, status: 'COMPLETED' });
    repo(FocusSession).findBy.mockResolvedValue([day('2026-12-04'), day('2026-12-05')]);
    await expect(subject.stats('u1', '2026-12-05')).resolves.toMatchObject({ todayMinutes: 25, goalStreak: 2 });
  });
});
