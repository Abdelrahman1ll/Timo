import { Column, Entity, Index, JoinColumn, ManyToOne, OneToOne, type Relation } from 'typeorm';
import { Created, uuid, UuidKey } from '../../../database/columns';
import { Device } from '../../devices/entities/device.entity';
import { User } from '../../users/entities/user.entity';
import { Family } from './family.entity';

/** A child connected to a family. A child belongs to one family at a time. */
@Entity('family_members')
export class FamilyMember {
  @UuidKey() id!: string;
  @Index() @Column(uuid) familyId!: string;
  @Column(uuid) childId!: string;
  /** The device the child connected from; null once it is removed from the child's account. */
  @Column({ ...uuid, nullable: true }) deviceId!: string | null;
  @Created() createdAt!: Date;

  @ManyToOne(() => Family, (family) => family.members, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'familyId' })
  family?: Relation<Family>;

  @OneToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'childId' })
  child?: Relation<User>;

  @ManyToOne(() => Device, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'deviceId' })
  device?: Relation<Device> | null;
}
