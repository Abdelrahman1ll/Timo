import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany, type Relation } from 'typeorm';
import { Created, Updated, UuidKey } from '../../../database/columns';
import { RoutineItemCompletion } from './routine-item-completion.entity';
import { Routine } from './routine.entity';

@Entity('routine_items')
export class RoutineItem {
  @UuidKey() id!: string;
  @Index() @Column({ type: 'uuid' }) routineId!: string;
  @Column({ type: 'text' }) title!: string;
  @Column({ type: 'text', nullable: true }) description!: string | null;
  @Column({ type: 'text' }) startTime!: string;
  @Column({ type: 'text', nullable: true }) endTime!: string | null;
  @Column({ type: 'int', array: true, default: '{1,2,3,4,5,6,7}' }) days!: number[];
  /** Minutes before startTime; null disables the reminder. */
  @Column({ type: 'int', nullable: true }) reminderOffset!: number | null;
  @Created() createdAt!: Date;
  @Updated() updatedAt!: Date;

  @ManyToOne(() => Routine, (routine) => routine.items, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'routineId' })
  routine?: Relation<Routine>;

  @OneToMany(() => RoutineItemCompletion, (completion) => completion.item)
  completions?: Relation<RoutineItemCompletion>[];
}
