import { BadRequestException, ConflictException } from '@nestjs/common';
import { build, stub, user } from '../../../test/support/mocks';
import { TaskReminder } from '../reminders/entities/task-reminder.entity';
import { SyncService } from '../sync/sync.service';
import { TaskCategory } from './entities/task-category.entity';
import { TaskCompletion } from './entities/task-completion.entity';
import { Task } from './entities/task.entity';
import { occurrencesOn, TasksService, type TaskRow } from './tasks.service';

const daily = { id: 't1', date: '2026-12-01', recurrence: 'DAILY', recurrenceDays: [], recurrenceEnd: null, completions: [], reminders: [] };

describe('TasksService', () => {
  const setup = () =>
    build(TasksService, [Task, TaskCategory, TaskCompletion, TaskReminder], [stub(SyncService, { bump: jest.fn() })]);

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
    const where = (repo(Task).find.mock.calls[0][0] as { where: { title: { value: string } } }).where;
    expect(where.title.value).toBe('%50\\%\\_%');
  });
});
