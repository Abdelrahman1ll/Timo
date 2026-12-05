import { Column, Entity, Index, JoinColumn, ManyToOne, type Relation } from 'typeorm';
import { Created, timestamp, Updated, UuidKey } from '../../../database/columns';
import { Task } from '../../tasks/entities/task.entity';

@Entity('task_reminders')
export class TaskReminder {
  @UuidKey() id!: string;
  @Index() @Column({ type: 'uuid' }) taskId!: string;
  /** Minutes before the task's start (or due) time; 0 means at that time. */
  @Column({ type: 'int', default: 0 }) offsetMinutes!: number;
  /** An alarm uses the high-importance channel. */
  @Column({ type: 'boolean', default: false }) isAlarm!: boolean;
  @Column({ ...timestamp, nullable: true }) snoozedUntil!: Date | null;
  @Created() createdAt!: Date;
  @Updated() updatedAt!: Date;

  @ManyToOne(() => Task, (task) => task.reminders, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'taskId' })
  task?: Relation<Task>;
}
