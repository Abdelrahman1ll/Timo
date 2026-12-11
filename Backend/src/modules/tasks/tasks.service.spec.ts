import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { build, stub, user } from '../../../test/support/mocks';
import { CompletionNotifier } from './helpers/completion-notifier.service';
import { TaskReminder } from '../reminders/entities/task-reminder.entity';
import { SyncService } from '../sync/sync.service';
import { TaskCategory } from './entities/task-category.entity';
import { TaskCompletion } from './entities/task-completion.entity';
import { Task } from './entities/task.entity';
import { occurrencesOn, TasksService, type TaskRow } from './tasks.service';
import { SettingsService } from '../settings/settings.service';

const daily = { id: 't1', date: '2026-12-01', recurrence: 'DAILY', recurrenceDays: [], recurrenceEnd: null, completions: [], reminders: [] };

describe('TasksService', () => {
  const notifier = { completed: jest.fn() };
  const setup = () =>
    build(TasksService, [Task, TaskCategory, TaskCompletion, TaskReminder], [
      stub(SyncService, { bump: jest.fn() }),
      stub(CompletionNotifier, notifier),
      stub(SettingsService, { get: jest.fn(async () => ({ timezone: 'UTC' })) }),
    ]);
  const assigned = { id: 't1', date: '2026-12-01', recurrence: 'NONE', completedAt: null, assignedMemberId: 'm1', completions: [], reminders: [] };

  beforeEach(() => jest.clearAllMocks());

  it('keeps the child from changing or removing an assigned task', async () => {
    const { subject, repo } = await setup();
    repo(Task).findOne.mockResolvedValue(assigned);
    await expect(subject.update(user, 't1', { title: 'x' })).rejects.toThrow(ForbiddenException);
    await expect(subject.remove(user, 't1')).rejects.toThrow(ForbiddenException);
    await expect(subject.postpone(user, 't1', { date: '2026-12-09' })).rejects.toThrow(ForbiddenException);
    expect(repo(Task).update).not.toHaveBeenCalled();
    expect(repo(Task).delete).not.toHaveBeenCalled();
  });

  it('lets only the assigning parent change it', async () => {
    const { subject, repo } = await setup();
    repo(Task).findOne.mockResolvedValue(assigned);
    await expect(subject.remove(user, 't1', 'other')).rejects.toThrow(NotFoundException);
    await subject.remove(user, 't1', 'm1');
    expect(repo(Task).delete).toHaveBeenCalledTimes(1);
  });

  it('uses the client copy id to make repeating-task postpones safe to retry', async () => {
    const { subject, repo, dataSource } = await setup();
    const repeating = {
      ...daily,
      userId: user.id,
      assignedMemberId: null,
      title: 'Stretch',
      description: null,
      notes: null,
      priority: 'MEDIUM',
      categoryId: null,
      date: '2026-12-01',
      dueDate: null,
      startTime: '07:00',
      dueTime: null,
      recurrenceDays: [],
      recurrenceEnd: null,
      completedAt: null,
      category: null,
    };
    const copyId = '00000000-0000-4000-8000-000000000001';
    repo(Task).findOne.mockResolvedValue(repeating);
    repo(Task).findOneBy.mockResolvedValueOnce(null).mockResolvedValueOnce({ ...repeating, id: copyId, recurrence: 'NONE' });

    await subject.postpone(user, 't1', { id: copyId, date: '2026-12-02', occurrenceDate: '2026-12-01' });
    await subject.postpone(user, 't1', { id: copyId, date: '2026-12-02', occurrenceDate: '2026-12-01' });

    expect(repo(Task).insert).toHaveBeenCalledWith(expect.objectContaining({ id: copyId, date: '2026-12-02' }));
    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
    expect(repo(Task).findOneBy).toHaveBeenLastCalledWith({ id: copyId });
  });

  it('keeps legacy same-day due-time patches working when dueDate is omitted', async () => {
    const { subject, repo } = await setup();
    const current = {
      ...assigned,
      userId: user.id,
      assignedMemberId: null,
      date: '2026-12-01',
      dueDate: null,
      startTime: null,
      dueTime: null,
      recurrence: 'NONE',
      recurrenceDays: [],
      recurrenceEnd: null,
      completedAt: null,
      reminders: [],
      completions: [],
      category: null,
    };
    repo(Task).findOne.mockResolvedValue(current);
    repo(Task).findOneBy.mockResolvedValue(current);
    await subject.update(user, 't1', { dueTime: '18:00' });
    expect(repo(Task).update).toHaveBeenCalledWith(
      { id: 't1', userId: user.id },
      expect.objectContaining({ dueDate: current.date, dueTime: '18:00' }),
    );
  });

  it('stores and returns local midnight and early-morning schedule values unchanged', async () => {
    const { subject, repo } = await setup();
    const stored = {
      id: 'new',
      userId: user.id,
      assignedMemberId: null,
      title: 'Early task',
      date: '2026-12-09',
      startTime: '00:20',
      dueDate: '2026-12-09',
      dueTime: '04:30',
      recurrence: 'NONE',
      recurrenceDays: [],
      recurrenceEnd: null,
      reminders: [],
    };
    repo(Task).findOneByOrFail.mockResolvedValue(stored);
    repo(Task).findOne.mockResolvedValue(stored);

    const result = await subject.create(user, {
      title: stored.title,
      date: stored.date,
      startTime: stored.startTime,
      dueDate: stored.dueDate,
      dueTime: stored.dueTime,
    });

    expect(repo(Task).insert).toHaveBeenCalledWith(expect.objectContaining({
      date: '2026-12-09',
      startTime: '00:20',
      dueDate: '2026-12-09',
      dueTime: '04:30',
    }));
    expect(result).toMatchObject({
      date: '2026-12-09',
      startTime: '00:20',
      dueDate: '2026-12-09',
      dueTime: '04:30',
    });
  });

  it('tells the parent when an assigned task is first completed', async () => {
    const { subject, repo } = await setup();
    repo(Task).findOne.mockResolvedValue(assigned);
    await subject.setCompleted(user, 't1', true);
    expect(notifier.completed).toHaveBeenCalledWith('m1', assigned, null);
    repo(Task).findOne.mockResolvedValue({ ...assigned, completedAt: new Date() });
    await subject.setCompleted(user, 't1', true);
    await subject.setCompleted(user, 't1', false);
    expect(notifier.completed).toHaveBeenCalledTimes(1);
  });

  it('hides an occurrence that was moved and marks a completed one', () => {
    const tasks = [
      { ...daily, completions: [{ localDate: '2026-12-02', skipped: true }] },
      { ...daily, id: 't2', completions: [{ localDate: '2026-12-02', skipped: false }] },
    ] as unknown as TaskRow[];
    expect(occurrencesOn(tasks, '2026-12-02')).toMatchObject([{ id: 't2', completed: true }]);
  });

  it('refuses an id that belongs to another user', async () => {
    const { subject, repo } = await setup();
    repo(Task).findOneBy.mockResolvedValue({ id: 't1', userId: 'other' });
    await expect(subject.create(user, { id: 't1', title: 'x' })).rejects.toThrow(ConflictException);
  });

  it('needs the date of an occurrence to complete a repeating task', async () => {
    const { subject, repo } = await setup();
    repo(Task).findOne.mockResolvedValue(daily);
    await expect(subject.setCompleted(user, 't1', true)).rejects.toThrow(BadRequestException);
  });

  it('searches for the text literally', async () => {
    const { subject, repo } = await setup();
    await subject.list('u1', { search: '50%_' });
    const { where } = repo(Task).builder.setFindOptions.mock.calls[0][0] as { where: { title: { value: string } } };
    expect(where.title.value).toBe('%50\\%\\_%');
  });

  it('lists unscheduled tasks and unset times last', async () => {
    const { subject, repo } = await setup();
    await subject.list('u1', {});
    const { orderBy, addOrderBy } = repo(Task).builder;
    expect(orderBy).toHaveBeenCalledWith('COALESCE(task.date, task.dueDate) IS NULL');
    expect(addOrderBy.mock.calls).toEqual([['COALESCE(task.date, task.dueDate)'], ['task.startTime IS NULL'], ['task.startTime']]);
  });

  it('marks a task overdue on its due date only after the due time', async () => {
    const check = async (now: string) => {
      jest.useFakeTimers().setSystemTime(new Date(now));
      try {
        const { subject, repo } = await setup();
        const due = { date: '2026-12-08', dueDate: '2026-12-09', dueTime: '04:00', recurrence: 'NONE', completedAt: null };
        repo(Task).find.mockResolvedValueOnce([]).mockResolvedValueOnce([due]).mockResolvedValueOnce([]);
        return (await subject.agenda('u1', '2026-12-09')).overdue;
      } finally {
        jest.useRealTimers();
      }
    };

    await expect(check('2026-12-09T03:59:00Z')).resolves.toHaveLength(0);
    await expect(check('2026-12-09T04:01:00Z')).resolves.toHaveLength(1);
  });

  describe('tasks that wait for another', () => {
    const open = { ...assigned, userId: user.id, assignedMemberId: null, afterTaskId: null, dueDate: null, startTime: null, dueTime: null, recurrenceDays: [], recurrenceEnd: null, category: null };

    it('refuses to wait for itself, a repeating task, a finished task or a missing one', async () => {
      const { subject, repo } = await setup();
      repo(Task).findOne.mockResolvedValue({ ...open, id: 'p1', recurrence: 'DAILY' });
      await expect(subject.create(user, { title: 'Buy', afterTaskId: 'p1' })).rejects.toThrow('repeating');
      repo(Task).findOne.mockResolvedValue({ ...open, id: 'p1', completedAt: new Date() });
      await expect(subject.create(user, { title: 'Buy', afterTaskId: 'p1' })).rejects.toThrow('already done');
      repo(Task).findOne.mockResolvedValue(null);
      await expect(subject.create(user, { title: 'Buy', afterTaskId: 'p1' })).rejects.toThrow(NotFoundException);
      await expect(subject.update(user, 't1', { afterTaskId: 't1' })).rejects.toThrow();
      expect(repo(Task).insert).not.toHaveBeenCalled();
    });

    it('refuses a chain that loops back', async () => {
      const { subject, repo } = await setup();
      const byId: Record<string, object> = {
        t1: { ...open, id: 't1', reminders: [], completions: [] },
        p1: { ...open, id: 'p1', afterTaskId: 't1' },
      };
      repo(Task).findOne.mockImplementation(async ({ where }: any) => byId[where.id] ?? null);
      await expect(subject.update(user, 't1', { afterTaskId: 'p1' })).rejects.toThrow('wait for each other');
    });

    it('refuses a date for a task that is waiting', async () => {
      const { subject } = await setup();
      await expect(subject.create(user, { title: 'Buy', afterTaskId: 'p1', date: '2026-12-09' })).rejects.toThrow();
    });

    it('releases the waiting tasks onto today when their task is finished, once', async () => {
      const { subject, repo } = await setup();
      repo(Task).findOne.mockResolvedValue({ ...open, id: 'p1', reminders: [], completions: [] });
      await subject.setCompleted(user, 'p1', true);
      expect(repo(Task).update).toHaveBeenCalledWith({ userId: user.id, afterTaskId: 'p1' }, { afterTaskId: null, date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) });
      repo(Task).update.mockClear();
      repo(Task).findOne.mockResolvedValue({ ...open, id: 'p1', completedAt: new Date(), reminders: [], completions: [] });
      await subject.setCompleted(user, 'p1', true);
      expect(repo(Task).update).not.toHaveBeenCalledWith(expect.objectContaining({ afterTaskId: 'p1' }), expect.anything());
    });
  });
});
