import { Column, Entity, JoinColumn, ManyToOne, Unique, type Relation } from 'typeorm';
import { Updated, uuid, UuidKey, varchar } from '../../../database/columns';
import { Habit } from './habit.entity';

@Entity('habit_records')
@Unique(['habitId', 'localDate'])
export class HabitRecord {
  @UuidKey() id!: string;
  @Column(uuid) habitId!: string;
  @Column(varchar(10)) localDate!: string;
  @Column({ type: 'int', default: 1 }) count!: number;
  @Updated() updatedAt!: Date;

  @ManyToOne(() => Habit, (habit) => habit.records, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'habitId' })
  habit?: Relation<Habit>;
}
