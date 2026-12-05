import { Column, Entity, Index, JoinColumn, ManyToOne, type Relation } from 'typeorm';
import { Created, timestamp, uuid, UuidKey, varchar } from '../../../database/columns';
import { Family } from '../../families/entities/family.entity';

/** A short-lived, single-use invitation to a family. Only its hash is stored. */
@Entity('pairing_codes')
export class PairingCode {
  @UuidKey() id!: string;
  @Index() @Column(uuid) familyId!: string;
  @Column({ ...varchar(64), unique: true }) codeHash!: string;
  @Index() @Column(timestamp) expiresAt!: Date;
  @Column({ ...timestamp, nullable: true }) usedAt!: Date | null;
  @Created() createdAt!: Date;

  @ManyToOne(() => Family, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'familyId' })
  family?: Relation<Family>;
}
