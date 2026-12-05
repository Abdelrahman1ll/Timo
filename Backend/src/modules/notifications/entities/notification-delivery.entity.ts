import { Column, Entity, Index, JoinColumn, ManyToOne, type Relation } from 'typeorm';
import { Created, Updated, UuidKey } from '../../../database/columns';
import { Device } from '../../devices/entities/device.entity';
import { Notification } from './notification.entity';

export const DeliveryChannel = { LOCAL: 'LOCAL', PUSH: 'PUSH' } as const;
export type DeliveryChannel = (typeof DeliveryChannel)[keyof typeof DeliveryChannel];

export const DeliveryStatus = { SCHEDULED: 'SCHEDULED', SENT: 'SENT', DELIVERED: 'DELIVERED', OPENED: 'OPENED', CANCELLED: 'CANCELLED', FAILED: 'FAILED' } as const;
export type DeliveryStatus = (typeof DeliveryStatus)[keyof typeof DeliveryStatus];

@Entity('notification_deliveries')
export class NotificationDelivery {
  @UuidKey() id!: string;
  @Index() @Column({ type: 'uuid' }) notificationId!: string;
  @Index() @Column({ type: 'uuid' }) deviceId!: string;
  @Column({ type: 'enum', enum: Object.values(DeliveryChannel), enumName: 'delivery_channel' }) channel!: DeliveryChannel;
  @Column({ type: 'enum', enum: Object.values(DeliveryStatus), enumName: 'delivery_status' }) status!: DeliveryStatus;
  @Column({ type: 'text', nullable: true }) providerId!: string | null;
  @Column({ type: 'text', nullable: true }) error!: string | null;
  @Created() createdAt!: Date;
  @Updated() updatedAt!: Date;

  @ManyToOne(() => Notification, (notification) => notification.deliveries, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'notificationId' })
  notification?: Relation<Notification>;

  @ManyToOne(() => Device, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'deviceId' })
  device?: Relation<Device>;
}
