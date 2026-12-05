import { Column, Entity, Index, JoinColumn, ManyToOne, type Relation } from 'typeorm';
import { Created, Updated, uuid, UuidKey } from '../../../database/columns';
import { Device } from '../../devices/entities/device.entity';
import { Family } from '../../families/entities/family.entity';
import { User } from '../../users/entities/user.entity';

export const PairingStatus = { PENDING: 'PENDING', APPROVED: 'APPROVED', REJECTED: 'REJECTED', CANCELLED: 'CANCELLED' } as const;
export type PairingStatus = (typeof PairingStatus)[keyof typeof PairingStatus];

/** A child asking to join a family; nothing is connected until the parent approves. */
@Entity('pairing_requests')
@Index(['familyId', 'status'])
export class PairingRequest {
  @UuidKey() id!: string;
  @Column(uuid) familyId!: string;
  @Index() @Column(uuid) childId!: string;
  /** The device the request was made from; removing it withdraws the request. */
  @Column(uuid) deviceId!: string;
  @Column({ type: 'enum', enum: Object.values(PairingStatus), default: PairingStatus.PENDING }) status!: PairingStatus;
  @Created() createdAt!: Date;
  @Updated() updatedAt!: Date;

  @ManyToOne(() => Family, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'familyId' })
  family?: Relation<Family>;

  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'childId' })
  child?: Relation<User>;

  @ManyToOne(() => Device, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'deviceId' })
  device?: Relation<Device>;
}
