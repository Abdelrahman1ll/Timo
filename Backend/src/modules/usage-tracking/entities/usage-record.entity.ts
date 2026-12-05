import { Column, Entity, Index, JoinColumn, ManyToOne, Unique, type Relation } from 'typeorm';
import { Updated, UuidKey } from '../../../database/columns';
import { Device } from '../../devices/entities/device.entity';
import { User } from '../../users/entities/user.entity';

@Entity('usage_records')
@Unique(['deviceId', 'appIdentifier', 'localDate'])
@Index(['userId', 'localDate'])
export class UsageRecord {
  @UuidKey() id!: string;
  @Column({ type: 'uuid' }) userId!: string;
  @Column({ type: 'uuid' }) deviceId!: string;
  @Column({ type: 'text' }) appIdentifier!: string;
  @Column({ type: 'text' }) appName!: string;
  @Column({ type: 'text' }) localDate!: string;
  @Column({ type: 'int' }) durationSec!: number;
  @Column({ type: 'int', default: 0 }) launchCount!: number;
  @Updated() updatedAt!: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'userId' })
  user?: Relation<User>;

  @ManyToOne(() => Device, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'deviceId' })
  device?: Relation<Device>;
}
