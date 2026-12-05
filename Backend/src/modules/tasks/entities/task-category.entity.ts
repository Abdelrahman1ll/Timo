import { Column, Entity, JoinColumn, ManyToOne, Unique, type Relation } from 'typeorm';
import { Created, UuidKey } from '../../../database/columns';
import { User } from '../../users/entities/user.entity';

@Entity('task_categories')
@Unique(['userId', 'name'])
export class TaskCategory {
  @UuidKey() id!: string;
  @Column({ type: 'uuid' }) userId!: string;
  @Column({ type: 'text' }) name!: string;
  @Column({ type: 'text', default: '#4B4DED' }) color!: string;
  @Created() createdAt!: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'userId' })
  user?: Relation<User>;
}
