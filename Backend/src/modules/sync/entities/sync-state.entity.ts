import { Column, Entity, JoinColumn, OneToOne, PrimaryColumn, type Relation } from 'typeorm';
import { Updated } from '../../../database/columns';
import { User } from '../../users/entities/user.entity';

/** One row per user, bumped whenever anything a device must schedule or enforce changes. */
@Entity('sync_states')
export class SyncState {
  @PrimaryColumn({ type: 'uuid' }) userId!: string;
  @Column({ type: 'int', default: 1 }) version!: number;
  @Updated() updatedAt!: Date;

  @OneToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user?: Relation<User>;
}
