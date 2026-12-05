import { Column, Entity, JoinColumn, ManyToOne, Unique, type Relation } from 'typeorm';
import { Created, uuid, UuidKey, varchar } from '../../../database/columns';
import { User } from '../../users/entities/user.entity';

@Entity('task_categories')
@Unique(['userId', 'name'])
export class TaskCategory {
  @UuidKey() id!: string;
  @Column(uuid) userId!: string;
  @Column(varchar(60)) name!: string;
  @Column({ ...varchar(7), default: '#4B4DED' }) color!: string;
  @Created() createdAt!: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'userId' })
  user?: Relation<User>;
}
