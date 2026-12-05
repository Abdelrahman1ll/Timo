import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn, type Relation } from 'typeorm';
import { Updated } from '../../../database/columns';
import { User } from '../../users/entities/user.entity';

@Entity('user_settings')
export class UserSettings {
  @PrimaryColumn({ type: 'uuid' }) userId!: string;
  @Column({ type: 'text', default: 'UTC' }) timezone!: string;
  @Column({ type: 'text', default: 'en' }) language!: string;
  @Column({ type: 'text', default: 'system' }) theme!: string;
  @Column({ type: 'int', default: 1 }) weekStartsOn!: number;
  @Column({ type: 'boolean', default: true }) notificationsEnabled!: boolean;
  @Column({ type: 'boolean', default: true }) soundEnabled!: boolean;
  @Column({ type: 'boolean', default: true }) vibrationEnabled!: boolean;
  @Column({ type: 'boolean', default: true }) taskReminders!: boolean;
  @Column({ type: 'boolean', default: true }) routineReminders!: boolean;
  @Column({ type: 'boolean', default: true }) habitReminders!: boolean;
  @Column({ type: 'boolean', default: true }) limitWarnings!: boolean;
  @Column({ type: 'boolean', default: true }) announcements!: boolean;
  @Column({ type: 'int', default: 80 }) limitWarningPercent!: number;
  @Column({ type: 'int', default: 10 }) snoozeMinutes!: number;
  @Column({ type: 'int', default: 25 }) focusMinutes!: number;
  @Column({ type: 'int', default: 5 }) shortBreakMinutes!: number;
  @Column({ type: 'int', default: 15 }) longBreakMinutes!: number;
  @Column({ type: 'int', default: 4 }) sessionsBeforeLong!: number;
  @Column({ type: 'int', default: 120 }) dailyFocusGoalMinutes!: number;
  @Column({ type: 'int', default: 180 }) dailyScreenGoalMinutes!: number;
  /** Application identifiers that stay usable during focus sessions. */
  @Column({ type: 'text', array: true, default: '{}' }) focusAllowedApps!: string[];
  @Updated() updatedAt!: Date;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user?: Relation<User>;
}
