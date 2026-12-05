import { Column, Entity, JoinColumn, ManyToOne, Unique, type Relation } from 'typeorm';
import { currentTimestamp, timestamp, uuid, UuidKey, varchar } from '../../../database/columns';
import { Task } from './task.entity';

@Entity('task_completions')
@Unique(['taskId', 'localDate'])
export class TaskCompletion {
  @UuidKey() id!: string;
  @Column(uuid) taskId!: string;
  @Column(varchar(10)) localDate!: string;
  /** True when this occurrence was moved elsewhere instead of being done. */
  @Column({ type: 'boolean', default: false }) skipped!: boolean;
  @Column({ ...timestamp, default: currentTimestamp }) completedAt!: Date;

  @ManyToOne(() => Task, (task) => task.completions, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'taskId' })
  task?: Relation<Task>;
}
