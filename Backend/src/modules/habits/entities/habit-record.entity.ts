import { Column, Entity, JoinColumn, ManyToOne, Unique, type Relation } from 'typeorm';
import { Updated, UuidKey } from '../../../database/columns';
import { Habit } from './habit.entity';

@Entity('habit_records')
@Unique(['habitId', 'localDate'])
export class HabitRecord {
  @UuidKey() id!: string;
  @Column({ type: 'uuid' }) habitId!: string;
  @Column({ type: 'text' }) localDate!: string;
  @Column({ type: 'int', default: 1 }) count!: number;
  @Updated() updatedAt!: Date;

  @ManyToOne(() => Habit, (habit) => habit.records, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'habitId' })
  habit?: Relation<Habit>;
}
