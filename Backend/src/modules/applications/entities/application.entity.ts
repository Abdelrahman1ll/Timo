import { Column, Entity, Index, JoinColumn, ManyToOne, Unique, type Relation } from 'typeorm';
import { Created, Updated, UuidKey } from '../../../database/columns';
import { Device, Platform } from '../../devices/entities/device.entity';
import { User } from '../../users/entities/user.entity';
import { AppGroup } from './app-group.entity';

@Entity('applications')
@Unique(['userId', 'platform', 'appIdentifier'])
export class Application {
  @UuidKey() id!: string;
  @Index() @Column({ type: 'uuid' }) userId!: string;
  /** iOS selection tokens are only valid on the device that created them. */
  @Column({ type: 'uuid', nullable: true }) deviceId!: string | null;
  @Column({ type: 'enum', enum: Object.values(Platform), enumName: 'platform' }) platform!: Platform;
  /** Android package name, or an opaque iOS selection id. */
  @Column({ type: 'text' }) appIdentifier!: string;
  @Column({ type: 'text' }) displayName!: string;
  @Column({ type: 'text', nullable: true }) category!: string | null;
  @Column({ type: 'boolean', default: true }) isControlled!: boolean;
  @Column({ type: 'boolean', default: false }) blockInFocus!: boolean;
  @Index() @Column({ type: 'uuid', nullable: true }) groupId!: string | null;
  @Created() createdAt!: Date;
  @Updated() updatedAt!: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'userId' })
  user?: Relation<User>;

  @ManyToOne(() => Device, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'deviceId' })
  device?: Relation<Device> | null;

  @ManyToOne(() => AppGroup, (group) => group.apps, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'groupId' })
  group?: Relation<AppGroup> | null;
}
