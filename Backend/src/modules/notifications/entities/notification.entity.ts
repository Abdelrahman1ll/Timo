import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany, Unique, type Relation } from 'typeorm';
import { Created, timestamp, UuidKey } from '../../../database/columns';
import { User } from '../../users/entities/user.entity';
import { NotificationDelivery } from './notification-delivery.entity';

export const NotificationType = { TASK: 'TASK', ROUTINE: 'ROUTINE', HABIT: 'HABIT', FOCUS: 'FOCUS', LIMIT_WARNING: 'LIMIT_WARNING', LIMIT_REACHED: 'LIMIT_REACHED', ANNOUNCEMENT: 'ANNOUNCEMENT', SYSTEM: 'SYSTEM' } as const;
export type NotificationType = (typeof NotificationType)[keyof typeof NotificationType];

@Entity('notifications')
@Unique(['userId', 'dedupeKey'])
@Index(['userId', 'createdAt'])
export class Notification {
  @UuidKey() id!: string;
  @Column({ type: 'uuid' }) userId!: string;
  @Column({ type: 'enum', enum: Object.values(NotificationType), enumName: 'notification_type' }) type!: NotificationType;
  @Column({ type: 'text' }) title!: string;
  @Column({ type: 'text' }) body!: string;
  @Column({ type: 'jsonb', nullable: true }) data!: Record<string, string> | null;
  /** Makes notifications reported by devices idempotent. */
  @Column({ type: 'text', nullable: true }) dedupeKey!: string | null;
  /** When the server last pushed this reminder; claiming it keeps it from being sent twice. */
  @Column({ ...timestamp, nullable: true }) pushedAt!: Date | null;
  @Column({ ...timestamp, nullable: true }) readAt!: Date | null;
  @Created() createdAt!: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'userId' })
  user?: Relation<User>;

  @OneToMany(() => NotificationDelivery, (delivery) => delivery.notification)
  deliveries?: Relation<NotificationDelivery>[];
}
