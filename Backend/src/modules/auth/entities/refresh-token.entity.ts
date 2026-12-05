import { Column, Entity, Index, JoinColumn, ManyToOne, type Relation } from 'typeorm';
import { Created, timestamp, UuidKey } from '../../../database/columns';
import { Device } from '../../devices/entities/device.entity';
import { User } from '../../users/entities/user.entity';

@Entity('refresh_tokens')
export class RefreshToken {
  @UuidKey() id!: string;
  @Index() @Column({ type: 'uuid' }) userId!: string;
  @Column({ type: 'uuid', nullable: true }) deviceId!: string | null;
  /** All rotations of one login share a family; reusing an old token revokes the family. */
  @Index() @Column({ type: 'uuid' }) familyId!: string;
  @Column({ type: 'text', unique: true }) tokenHash!: string;
  @Column(timestamp) expiresAt!: Date;
  @Column({ ...timestamp, nullable: true }) usedAt!: Date | null;
  @Column({ ...timestamp, nullable: true }) revokedAt!: Date | null;
  @Column({ type: 'text', nullable: true }) userAgent!: string | null;
  @Created() createdAt!: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'userId' })
  user?: Relation<User>;

  @ManyToOne(() => Device, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'deviceId' })
  device?: Relation<Device> | null;
}
