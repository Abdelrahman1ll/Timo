import { Column, Entity, JoinColumn, ManyToOne, Unique, type Relation } from 'typeorm';
import { Created, Updated, uuid, UuidKey, varchar } from '../../../database/columns';
import type { BlockWindow } from '../../app-limits/entities/app-limit.entity';
import { FamilyMember } from '../../families/entities/family-member.entity';

/** `appIdentifier` of the rule that covers the whole phone. */
export const WHOLE_PHONE = '*';

/**
 * What a parent allows. Kept apart from the limits people set for themselves,
 * so the child has no route that changes it.
 */
@Entity('parental_rules')
@Unique(['memberId', 'appIdentifier'])
export class ParentalRule {
  @UuidKey() id!: string;
  @Column(uuid) memberId!: string;
  @Column(varchar(255)) appIdentifier!: string;
  /** Empty for the whole phone. */
  @Column({ ...varchar(120), default: '' }) appName!: string;
  @Column({ type: 'boolean', default: false }) blocked!: boolean;
  /** Minutes per day; null means no time budget. */
  @Column({ type: 'int', nullable: true }) dailyMinutes!: number | null;
  @Column({ type: 'json', nullable: true }) dayOverrides!: Record<string, number> | null;
  /** Hours in which use is not allowed. */
  @Column({ type: 'json', nullable: true }) blockWindows!: BlockWindow[] | null;
  /** The parent may let the child ask for a small temporary extension once blocked. */
  @Column({ type: 'boolean', default: false }) allowExceptions!: boolean;
  @Column({ type: 'int', default: 5 }) exceptionMinutes!: number;
  @Column({ type: 'int', default: 3 }) maxExceptionsPerDay!: number;
  @Created() createdAt!: Date;
  @Updated() updatedAt!: Date;

  @ManyToOne(() => FamilyMember, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'memberId' })
  member?: Relation<FamilyMember>;
}
