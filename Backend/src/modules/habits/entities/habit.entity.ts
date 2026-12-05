import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany, type Relation } from 'typeorm';
import { Created, timestamp, Updated, UuidKey } from '../../../database/columns';
import { User } from '../../users/entities/user.entity';
import { HabitRecord } from './habit-record.entity';

export const HabitFrequency = { DAILY: 'DAILY', WEEKLY: 'WEEKLY' } as const;
export type HabitFrequency = (typeof HabitFrequency)[keyof typeof HabitFrequency];

@Entity('habits')
export class Habit {
  @UuidKey() id!: string;
  @Index() @Column({ type: 'uuid' }) userId!: string;
  @Column({ type: 'text' }) title!: string;
  @Column({ type: 'text', nullable: true }) description!: string | null;
  @Column({ type: 'text', default: '#17B3A3' }) color!: string;
  @Column({ type: 'enum', enum: Object.values(HabitFrequency), enumName: 'habit_frequency', default: 'DAILY' }) frequency!: HabitFrequency;
  /** DAILY: the scheduled weekdays. WEEKLY: ignored. */
  @Column({ type: 'int', array: true, default: '{1,2,3,4,5,6,7}' }) days!: number[];
  /** DAILY: repetitions per day. WEEKLY: completions per week. */
  @Column({ type: 'int', default: 1 }) targetCount!: number;
  @Column({ type: 'text', nullable: true }) reminderTime!: string | null;
  @Column({ type: 'text' }) startDate!: string;
  @Column({ ...timestamp, nullable: true }) archivedAt!: Date | null;
  @Created() createdAt!: Date;
  @Updated() updatedAt!: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'userId' })
  user?: Relation<User>;

  @OneToMany(() => HabitRecord, (record) => record.habit)
  records?: Relation<HabitRecord>[];
}
