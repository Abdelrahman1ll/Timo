import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany, type Relation } from 'typeorm';
import { Created, jsonList, timestamp, Updated, uuid, UuidKey, varchar } from '../../../database/columns';
import { FamilyMember } from '../../families/entities/family-member.entity';
import { TaskReminder } from '../../reminders/entities/task-reminder.entity';
import { User } from '../../users/entities/user.entity';
import { TaskCategory } from './task-category.entity';
import { TaskCompletion } from './task-completion.entity';

export const TaskPriority = { LOW: 'LOW', MEDIUM: 'MEDIUM', HIGH: 'HIGH', URGENT: 'URGENT' } as const;
export type TaskPriority = (typeof TaskPriority)[keyof typeof TaskPriority];

export const RecurrenceType = { NONE: 'NONE', DAILY: 'DAILY', WEEKLY: 'WEEKLY', MONTHLY: 'MONTHLY', CUSTOM: 'CUSTOM' } as const;
export type RecurrenceType = (typeof RecurrenceType)[keyof typeof RecurrenceType];

// Wall-clock values are local strings ("YYYY-MM-DD", "HH:mm") read in the user's timezone,
// so a 07:00 task stays at 07:00 after travel or a clock change.
@Entity('tasks')
@Index(['userId', 'date'])
@Index('IDX_tasks_user_dueDate', ['userId', 'dueDate'])
@Index(['userId', 'completedAt'])
export class Task {
  @UuidKey() id!: string;
  @Column(uuid) userId!: string;
  @Column({ ...uuid, nullable: true }) categoryId!: string | null;
  /** Set when a parent gave this task. The child may complete it but not change or delete it. */
  @Column({ ...uuid, nullable: true }) assignedMemberId!: string | null;
  /**
   * The task this one waits for. While that task is open this one has no time; finishing it
   * releases this one onto the day it was finished.
   */
  @Column({ ...uuid, nullable: true }) afterTaskId!: string | null;
  @Column({ type: 'text' }) title!: string;
  @Column({ type: 'text', nullable: true }) description!: string | null;
  @Column({ type: 'text', nullable: true }) notes!: string | null;
  @Column({ ...varchar(10), nullable: true }) date!: string | null;
  @Column({ ...varchar(10), nullable: true }) dueDate!: string | null;
  @Column({ type: 'text', nullable: true }) startTime!: string | null;
  @Column({ type: 'text', nullable: true }) dueTime!: string | null;
  @Column({ type: 'enum', enum: Object.values(TaskPriority), default: 'MEDIUM' }) priority!: TaskPriority;
  @Column({ type: 'enum', enum: Object.values(RecurrenceType), default: 'NONE' }) recurrence!: RecurrenceType;
  @Column(jsonList()) recurrenceDays!: number[];
  @Column({ type: 'text', nullable: true }) recurrenceEnd!: string | null;
  /** Completion of a one-off task. Repeating tasks use TaskCompletion. */
  @Column({ ...timestamp, nullable: true }) completedAt!: Date | null;
  @Created() createdAt!: Date;
  @Updated() updatedAt!: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'userId' })
  user?: Relation<User>;

  @ManyToOne(() => TaskCategory, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'categoryId' })
  category?: Relation<TaskCategory> | null;

  /** Disconnecting a child leaves the task with them, as their own. */
  @ManyToOne(() => FamilyMember, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'assignedMemberId' })
  assignedMember?: Relation<FamilyMember> | null;

  /** Deleting the task it waited for leaves this one as an ordinary task. */
  @ManyToOne(() => Task, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'afterTaskId' })
  afterTask?: Relation<Task> | null;

  @OneToMany(() => TaskReminder, (reminder) => reminder.task)
  reminders?: Relation<TaskReminder>[];

  @OneToMany(() => TaskCompletion, (completion) => completion.task)
  completions?: Relation<TaskCompletion>[];
}
