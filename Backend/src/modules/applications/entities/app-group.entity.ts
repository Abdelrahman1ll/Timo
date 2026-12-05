import { Column, Entity, JoinColumn, ManyToOne, OneToMany, Unique, type Relation } from 'typeorm';
import { Created, Updated, UuidKey } from '../../../database/columns';
import { User } from '../../users/entities/user.entity';
import { Application } from './application.entity';

@Entity('app_groups')
@Unique(['userId', 'name'])
export class AppGroup {
  @UuidKey() id!: string;
  @Column({ type: 'uuid' }) userId!: string;
  @Column({ type: 'text' }) name!: string;
  @Column({ type: 'text', default: '#4B4DED' }) color!: string;
  @Created() createdAt!: Date;
  @Updated() updatedAt!: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'userId' })
  user?: Relation<User>;

  @OneToMany(() => Application, (application) => application.group)
  apps?: Relation<Application>[];
}
