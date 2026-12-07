import { Column, Entity, JoinColumn, ManyToOne, Unique, type Relation } from 'typeorm';
import { Updated, uuid, UuidKey, varchar } from '../../../database/columns';
import { FamilyMember } from '../../families/entities/family-member.entity';

/** An app installed on a connected child's device. Disconnecting the child deletes the list. */
@Entity('child_apps')
@Unique(['memberId', 'appIdentifier'])
export class ChildApp {
  @UuidKey() id!: string;
  @Column(uuid) memberId!: string;
  @Column(varchar(255)) appIdentifier!: string;
  @Column({ type: 'text' }) displayName!: string;
  @Column({ type: 'text', nullable: true }) category!: string | null;
  /** Reported by Android from ApplicationInfo flags, never inferred from a name. */
  @Column({ default: false }) isSystem!: boolean;
  @Updated() updatedAt!: Date;

  @ManyToOne(() => FamilyMember, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'memberId' })
  member?: Relation<FamilyMember>;
}
