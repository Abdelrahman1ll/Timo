import { Column, Entity, Index, JoinColumn, ManyToOne, type Relation } from 'typeorm';
import { Created, timestamp, uuid, UuidKey, varchar } from '../../../database/columns';
import { User } from '../../users/entities/user.entity';

/** A code emailed to someone who forgot their password. A user has one at a time. */
@Entity('password_resets')
export class PasswordReset {
  @UuidKey() id!: string;
  @Index() @Column(uuid) userId!: string;
  /** Only a hash is stored: the code itself exists in the email alone. */
  @Column(varchar(64)) codeHash!: string;
  @Column(timestamp) expiresAt!: Date;
  /** Wrong guesses so far; the code stops working after a few. */
  @Column({ type: 'int', default: 0 }) attempts!: number;
  @Column({ ...timestamp, nullable: true }) usedAt!: Date | null;
  @Created() createdAt!: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'userId' })
  user?: Relation<User>;
}
