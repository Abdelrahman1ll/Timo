import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { build, stub, user } from '../../../test/support/mocks';
import { CompletionNotifier } from './helpers/completion-notifier.service';
import { TaskReminder } from '../reminders/entities/task-reminder.entity';
import { SyncService } from '../sync/sync.service';
import { TaskCategory } from './entities/task-category.entity';
import { TaskCompletion } from './entities/task-completion.entity';
import { Task } from './entities/task.entity';
import { occurrencesOn, TasksService, type TaskRow } from './tasks.service';

const daily = { id: 't1', date: '2026-12-01', recurrence: 'DAILY', recurrenceDays: [], recurrenceEnd: null, completions: [], reminders: [] };

describe('TasksService', () => {
  const notifier = { completed: jest.fn() };
  const setup = () =>
    build(TasksService, [Task, TaskCategory, TaskCompletion, TaskReminder], [
      stub(SyncService, { bump: jest.fn() }),
      stub(CompletionNotifier, notifier),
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
    expect(orderBy).toHaveBeenCalledWith('task.date IS NULL');
    expect(addOrderBy.mock.calls).toEqual([['task.date'], ['task.startTime IS NULL'], ['task.startTime']]);
  });
});
