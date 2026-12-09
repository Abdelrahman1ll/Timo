import { build, stub, user } from '../../../test/support/mocks';
import { FamiliesService } from '../families/families.service';
import { NotificationsService } from '../notifications/notifications.service';
import { SettingsService } from '../settings/settings.service';
import { TasksService } from '../tasks/tasks.service';
import { ChildTasksService } from './child-tasks.service';
import { TtsService } from '../notifications/helpers/tts.service';

describe('ChildTasksService', () => {
  const families = { childOf: jest.fn() };
  const tasks = { assigned: jest.fn(), create: jest.fn(), update: jest.fn(), remove: jest.fn() };
  const notifications = { pushToUser: jest.fn() };
  const setup = () =>
    build(ChildTasksService, [], [
      stub(FamiliesService, families),
      stub(TasksService, tasks),
      stub(SettingsService, { get: jest.fn(async () => ({ timezone: 'UTC', language: 'en' })) }),
      stub(NotificationsService, notifications),
      stub(TtsService, { speechReference: jest.fn(async () => null) }),
    ]);
  const child = { id: 'c1', sessionId: 's1', deviceId: null };

  beforeEach(() => {
    jest.clearAllMocks();
    families.childOf.mockResolvedValue({ id: 'm1', child: { name: 'Omar' } });
    tasks.create.mockResolvedValue({ id: 't1', title: 'Homework' });
  });

  it('writes tasks into the child\u2019s account and announces new ones', async () => {
    const { subject } = await setup();
    const dto = { title: 'Homework', date: '2026-12-05' };
    await subject.create(user, 'c1', dto);
    await subject.update(user, 'c1', 't1', { title: 'x' });
    await subject.remove(user, 'c1', 't1');
    expect(families.childOf).toHaveBeenCalledWith('u1', 'c1');
    expect(tasks.create).toHaveBeenCalledWith(child, dto, 'm1');
    expect(tasks.update).toHaveBeenCalledWith(child, 't1', { title: 'x' }, 'm1');
    expect(tasks.remove).toHaveBeenCalledWith(child, 't1', 'm1');
    expect(notifications.pushToUser).toHaveBeenCalledWith('c1', expect.objectContaining({ body: 'Homework' }));
  });

  it('touches nothing for another parent\u2019s child', async () => {
    const { subject } = await setup();
    families.childOf.mockRejectedValue(new Error('Child not found'));
    await expect(subject.create(user, 'c9', { title: 'x', date: '2026-12-05' })).rejects.toThrow('Child not found');
    expect(tasks.create).not.toHaveBeenCalled();
  });

  it('summarizes the assigned tasks', async () => {
    const { subject } = await setup();
    const row = { recurrence: 'NONE', date: '2000-01-01', dueTime: null, completions: [], reminders: [] };
    tasks.assigned.mockResolvedValue([{ ...row, id: 'a', completedAt: new Date() }, { ...row, id: 'b', completedAt: null }]);
    const overview = await subject.overview('u1', 'c1');
    expect(overview.summary).toEqual({ completed: 1, pending: 0, overdue: 1, percentage: 50 });
    expect(overview.tasks.map((t) => t.status)).toEqual(['completed', 'overdue']);
  });
});
