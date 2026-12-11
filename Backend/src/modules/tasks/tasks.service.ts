import { BadRequestException, ConflictException, ForbiddenException, Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import {
  Between,
  DataSource,
  ILike,
  In,
  IsNull,
  LessThan,
  LessThanOrEqual,
  MoreThanOrEqual,
  Not,
  Repository,
  type EntityManager,
  type FindOptionsWhere,
} from 'typeorm';
import type { AuthUser } from '../../common/auth';
import { found } from '../../common/ownership';
import { assertRange } from '../../common/range.dto';
import { occursOn } from '../../common/recurrence';
import { addDays, dateRange, diffDays, todayIn, zonedToUtc } from '../../common/time';
import { defined, deleteRow, insertRow, updateRow, upsertRow } from '../../database/queries';
import { TaskReminder } from '../reminders/entities/task-reminder.entity';
import { SettingsService } from '../settings/settings.service';
import { SyncService } from '../sync/sync.service';
import type { CategoryDto } from './dto/category.dto';
import type { CreateTaskDto, ReminderInputDto } from './dto/create-task.dto';
import type { ListTasksDto } from './dto/list-tasks.dto';
import type { PostponeDto } from './dto/postpone.dto';
import type { UpdateCategoryDto } from './dto/update-category.dto';
import type { UpdateTaskDto } from './dto/update-task.dto';
import { TaskCategory } from './entities/task-category.entity';
import { TaskCompletion } from './entities/task-completion.entity';
import { Task } from './entities/task.entity';
import { CompletionNotifier } from './helpers/completion-notifier.service';
import { assertSchedule } from './helpers/task-rules';

/** A task with everything a client needs; relations are loaded with separate queries. */
const include = { relations: { reminders: true, category: true, completions: true }, relationLoadStrategy: 'query' } as const;
export type TaskRow = Task & { reminders: TaskReminder[]; category: TaskCategory | null; completions: TaskCompletion[] };

export function occurrenceOf(task: TaskRow, date: string) {
  const completion = task.completions.find((c) => c.localDate === date);
  const completed = task.recurrence === 'NONE' ? task.completedAt !== null : completion?.skipped === false;
  return { ...task, occurrenceDate: date, completed };
}

export function occurrencesOn(tasks: TaskRow[], date: string) {
  const timeFor = (task: TaskRow) => {
    const scheduledDate = task.date ?? task.dueDate;
    const dueDate = task.dueDate ?? task.date;
    return task.startTime ?? (dueDate === scheduledDate ? task.dueTime : null) ?? '99';
  };
  return tasks
    .filter((task) => occursOn(task, date) && !task.completions.some((c) => c.localDate === date && c.skipped))
    .map((task) => occurrenceOf(task, date))
    .sort((a, b) => timeFor(a).localeCompare(timeFor(b)));
}

const dateFilter = (from?: string, to?: string) =>
  from && to ? Between(from, to) : from ? MoreThanOrEqual(from) : to ? LessThanOrEqual(to) : undefined;

const addReminders = async (manager: EntityManager, taskId: string, reminders: Pick<ReminderInputDto, 'offsetMinutes' | 'isAlarm'>[]) => {
  const repo = manager.getRepository(TaskReminder);
  for (const { offsetMinutes, isAlarm } of reminders) await repo.insert({ taskId, offsetMinutes, isAlarm: isAlarm ?? true });
};

@Injectable()
export class TasksService {
  constructor(
    @InjectRepository(Task) private readonly tasks: Repository<Task>,
    @InjectRepository(TaskCategory) private readonly taskCategories: Repository<TaskCategory>,
    @InjectRepository(TaskCompletion) private readonly completions: Repository<TaskCompletion>,
    @InjectDataSource() private readonly database: DataSource,
    private readonly sync: SyncService,
    private readonly completionNotifier: CompletionNotifier,
    private readonly settings: SettingsService,
  ) {}

  private async find(options: Parameters<Repository<Task>['find']>[0]) {
    return (await this.tasks.find({ ...include, ...options })) as TaskRow[];
  }

  list(userId: string, { from, to, status = 'all', priority, categoryId, search }: ListTasksDto) {
    const date = dateFilter(from, to);
    const where: FindOptionsWhere<Task> = {
      userId,
      ...(priority ? { priority } : {}),
      ...(categoryId ? { categoryId } : {}),
      ...(status === 'open' ? { completedAt: IsNull() } : status === 'done' ? { completedAt: Not(IsNull()) } : {}),
      // The search text is matched literally, wildcards included.
      ...(search ? { title: ILike(`%${search.replace(/[\\%_]/g, '\\$&')}%`) } : {}),
    };
    const whereByDate = date ? [{ ...where, date }, { ...where, date: IsNull(), dueDate: date }] : where;
    // MySQL has no NULLS LAST: ordering by "is null" first puts unscheduled values at the end.
    return this.tasks
      .createQueryBuilder('task')
      .setFindOptions({ ...include, where: whereByDate, take: 500 })
      .orderBy('COALESCE(task.date, task.dueDate) IS NULL')
      .addOrderBy('COALESCE(task.date, task.dueDate)')
      .addOrderBy('task.startTime IS NULL')
      .addOrderBy('task.startTime')
      .getMany() as Promise<TaskRow[]>;
  }

  /** Every task that can occur between two dates. */
  candidates(userId: string, from: string, to: string) {
    const repeating = { userId, recurrence: Not('NONE' as const), date: LessThanOrEqual(to) };
    return this.find({
      where: [
        { userId, recurrence: 'NONE', date: Between(from, to) },
        { userId, recurrence: 'NONE', date: IsNull(), dueDate: Between(from, to) },
        { ...repeating, recurrenceEnd: IsNull() },
        { ...repeating, recurrenceEnd: MoreThanOrEqual(from) },
      ],
    });
  }

  async agenda(userId: string, date: string) {
    const [{ timezone }, candidates, overdueRows, unscheduled] = await Promise.all([
      this.settings.get(userId),
      this.candidates(userId, date, date),
      this.find({
        where: [
          { userId, recurrence: 'NONE', completedAt: IsNull(), dueDate: LessThanOrEqual(date) },
          { userId, recurrence: 'NONE', completedAt: IsNull(), dueDate: IsNull(), date: LessThanOrEqual(date) },
        ],
        order: { dueDate: 'ASC', date: 'ASC' },
        take: 100,
      }),
      this.find({ where: { userId, date: IsNull(), dueDate: IsNull(), completedAt: IsNull() }, take: 100 }),
    ]);
    const now = new Date();
    const overdue = overdueRows.filter((task) => {
      const dueDate = task.dueDate ?? task.date;
      if (!dueDate || dueDate < date) return !!dueDate;
      return dueDate === date && todayIn(timezone, now) === date && now > zonedToUtc(dueDate, task.dueTime ?? '23:59', timezone);
    });
    return { date, items: occurrencesOn(candidates, date), overdue, unscheduled };
  }

  async calendar(userId: string, from: string, to: string) {
    assertRange({ from, to }, 62);
    const tasks = await this.candidates(userId, from, to);
    return dateRange(from, to).map((date) => ({ date, items: occurrencesOn(tasks, date) }));
  }

  async get(userId: string, id: string) {
    return found((await this.tasks.findOne({ ...include, where: { id, userId } })) as TaskRow | null, 'Task');
  }

  /** Tasks a parent gave this child: every open one, and those finished from `since` on. */
  assigned(childId: string, memberId: string, since: Date) {
    const mine = { userId: childId, assignedMemberId: memberId };
    return this.find({
      where: [{ ...mine, completedAt: IsNull() }, { ...mine, completedAt: MoreThanOrEqual(since) }],
      order: { date: 'DESC' },
      take: 200,
    });
  }

  /**
   * A task is changed by whoever set it: the user their own, a parent the ones they assigned.
   * `assignedBy` is the family member a parent is acting for.
   */
  private async editable(userId: string, id: string, assignedBy?: string) {
    const task = await this.get(userId, id);
    if (assignedBy) found(task.assignedMemberId === assignedBy || null, 'Task');
    else if (task.assignedMemberId) throw new ForbiddenException('This task was set by your parent');
    return task;
  }

  private async assertCategory(userId: string, categoryId?: string | null) {
    if (categoryId) found((await this.taskCategories.existsBy({ id: categoryId, userId })) || null, 'Category');
  }

  /** The task waited for must be the user's own, open, one-off, and not itself waiting on this one. */
  private async assertAfter(userId: string, afterTaskId?: string | null, selfId?: string) {
    if (!afterTaskId) return;
    if (afterTaskId === selfId) throw new BadRequestException('A task cannot wait for itself');
    const parent = found(await this.tasks.findOne({ where: { id: afterTaskId, userId } }), 'Task');
    if (parent.recurrence !== 'NONE') throw new BadRequestException('A repeating task cannot be waited for');
    if (parent.completedAt) throw new BadRequestException('That task is already done');
    for (let next = parent.afterTaskId, hops = 0; next && selfId && hops < 50; hops++) {
      if (next === selfId) throw new BadRequestException('These tasks would wait for each other');
      next = (await this.tasks.findOne({ where: { id: next, userId } }))?.afterTaskId ?? null;
    }
  }

  async create(user: AuthUser, { reminders = [], ...dto }: CreateTaskDto, assignedBy?: string) {
    if (dto.id) {
      const existing = await this.tasks.findOneBy({ id: dto.id });
      if (existing) {
        if (existing.userId !== user.id || (assignedBy && existing.assignedMemberId !== assignedBy)) {
          throw new ConflictException('Task id is already in use');
        }
        return this.get(user.id, existing.id);
      }
    }
    await this.assertCategory(user.id, dto.categoryId);
    await this.assertAfter(user.id, dto.afterTaskId);
    const dueDate = dto.dueDate === undefined && dto.dueTime ? (dto.date ?? null) : (dto.dueDate ?? null);
    const values = { ...dto, dueDate };
    assertSchedule(
      {
        date: values.date ?? null,
        dueDate,
        startTime: values.startTime ?? null,
        dueTime: values.dueTime ?? null,
        recurrence: values.recurrence ?? 'NONE',
        recurrenceDays: values.recurrenceDays ?? [],
        recurrenceEnd: values.recurrenceEnd ?? null,
        afterTaskId: values.afterTaskId ?? null,
      },
      reminders.length,
    );
    const id = await this.database.transaction(async (manager) => {
      const task = await insertRow(manager.getRepository(Task), { ...values, userId: user.id, assignedMemberId: assignedBy ?? null });
      await addReminders(manager, task.id, reminders);
      return task.id;
    });
    await this.sync.bump(user.id, user.deviceId);
    return this.get(user.id, id);
  }

  async update(user: AuthUser, id: string, { reminders, ...dto }: UpdateTaskDto, assignedBy?: string) {
    const current = await this.editable(user.id, id, assignedBy);
    await this.assertCategory(user.id, dto.categoryId);
    if (dto.afterTaskId !== current.afterTaskId) await this.assertAfter(user.id, dto.afterTaskId, id);
    const changes = defined(dto);
    const legacyDueDate = changes.date !== undefined ? changes.date : current.date;
    const normalizedChanges =
      !('dueDate' in changes) && (changes.date !== undefined || (changes.dueTime && current.date))
        ? { ...changes, dueDate: legacyDueDate }
        : changes;
    assertSchedule({ ...current, ...normalizedChanges }, reminders?.length ?? current.reminders.length);
    const rescheduled = ['date', 'dueDate', 'startTime', 'dueTime'].some((key) => key in normalizedChanges);
    await this.database.transaction(async (manager) => {
      await updateRow(manager.getRepository(Task), { id, userId: user.id }, normalizedChanges, 'Task');
      const repo = manager.getRepository(TaskReminder);
      if (reminders) {
        await repo.delete({ taskId: id });
        await addReminders(manager, id, reminders);
      } else if (rescheduled) {
        await repo.update({ taskId: id }, { snoozedUntil: null });
      }
    });
    await this.sync.bump(user.id, user.deviceId);
    return this.get(user.id, id);
  }

  async remove(user: AuthUser, id: string, assignedBy?: string) {
    await this.editable(user.id, id, assignedBy);
    await deleteRow(this.tasks, { id, userId: user.id }, 'Task');
    await this.sync.bump(user.id, user.deviceId);
  }

  async removeMany(user: AuthUser, ids: string[]) {
    const unique = [...new Set(ids)];
    const tasks = await this.tasks.find({ where: { id: In(unique), userId: user.id } });
    const deletable = tasks.filter((task) => task.assignedMemberId === null).map((task) => task.id);
    if (!deletable.length) return;
    await this.tasks.delete({ id: In(deletable), userId: user.id });
    await this.sync.bump(user.id, user.deviceId);
  }

  private occurrenceDate(task: TaskRow, date?: string): string {
    if (!date || !occursOn(task, date)) throw new BadRequestException('Provide the date of an occurrence of this task');
    return date;
  }

  async setCompleted(user: AuthUser, id: string, completed: boolean, date?: string) {
    const task = await this.get(user.id, id);
    const localDate = task.recurrence === 'NONE' ? null : this.occurrenceDate(task, date);
    const wasCompleted = localDate === null ? task.completedAt !== null : occurrenceOf(task, localDate).completed;
    if (localDate === null) {
      await this.tasks.update({ id, userId: user.id }, { completedAt: completed ? (task.completedAt ?? new Date()) : null });
      if (completed && !wasCompleted) await this.release(user.id, id);
    } else if (completed) {
      await upsertRow(this.completions, { taskId: id, localDate, skipped: false }, ['taskId', 'localDate']);
    } else {
      await this.completions.delete({ taskId: id, localDate });
    }
    await this.sync.bump(user.id, user.deviceId);
    if (completed && !wasCompleted && task.assignedMemberId) {
      await this.completionNotifier.completed(task.assignedMemberId, task, localDate);
    }
    return this.get(user.id, id);
  }

  /** Tasks waiting for this one become ordinary tasks of the day it was finished. */
  private async release(userId: string, id: string) {
    const { timezone } = await this.settings.get(userId);
    await this.tasks.update({ userId, afterTaskId: id }, { afterTaskId: null, date: todayIn(timezone, new Date()) });
  }

  /**
   * One-off tasks move. For a repeating task only the chosen occurrence moves:
   * it is skipped in the series and recreated as a one-off task.
   */
  async postpone(user: AuthUser, id: string, dto: PostponeDto) {
    const task = await this.editable(user.id, id);
    if (dto.id) {
      const existing = await this.tasks.findOneBy({ id: dto.id });
      if (existing) {
        if (existing.userId !== user.id) throw new ConflictException('Task id belongs to another user');
        await this.sync.bump(user.id, user.deviceId);
        return this.get(user.id, dto.id);
      }
    }
    const times = { startTime: dto.startTime ?? task.startTime, dueTime: dto.dueTime ?? task.dueTime };
    const dueDateOffset = task.date && task.dueDate ? diffDays(task.date, task.dueDate) : 0;
    const dueDate = task.dueDate || task.dueTime ? addDays(dto.date, dueDateOffset) : null;
    assertSchedule({ ...task, ...times, date: dto.date, dueDate, recurrence: 'NONE', recurrenceEnd: null }, task.reminders.length);

    if (task.recurrence === 'NONE') {
      return this.update(user, id, { date: dto.date, dueDate, ...times } as UpdateTaskDto);
    }
    const localDate = this.occurrenceDate(task, dto.occurrenceDate);
    const movedId = await this.database.transaction(async (manager) => {
      await upsertRow(manager.getRepository(TaskCompletion), { taskId: id, localDate, skipped: true }, ['taskId', 'localDate']);
      const moved = await insertRow(manager.getRepository(Task), {
        id: dto.id,
        userId: user.id,
        title: task.title,
        description: task.description,
        notes: task.notes,
        priority: task.priority,
        categoryId: task.categoryId,
        date: dto.date,
        dueDate,
        ...times,
      });
      await addReminders(manager, moved.id, task.reminders);
      return moved.id;
    });
    await this.sync.bump(user.id, user.deviceId);
    return this.get(user.id, movedId);
  }

  categories(userId: string) {
    return this.taskCategories.find({ where: { userId }, order: { name: 'ASC' } });
  }

  async createCategory(user: AuthUser, dto: CategoryDto) {
    if (dto.id) {
      const existing = await this.taskCategories.findOneBy({ id: dto.id, userId: user.id });
      if (existing) return existing;
    }
    const category = await insertRow(this.taskCategories, { ...dto, userId: user.id });
    await this.sync.bump(user.id, user.deviceId);
    return category;
  }

  async updateCategory(user: AuthUser, id: string, dto: UpdateCategoryDto) {
    const category = await updateRow(this.taskCategories, { id, userId: user.id }, { ...dto, id: undefined });
    await this.sync.bump(user.id, user.deviceId);
    return category;
  }

  async removeCategory(user: AuthUser, id: string) {
    await deleteRow(this.taskCategories, { id, userId: user.id }, 'Category');
    await this.sync.bump(user.id, user.deviceId);
  }
}
