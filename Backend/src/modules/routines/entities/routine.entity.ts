import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany, type Relation } from 'typeorm';
import { Created, Updated, UuidKey } from '../../../database/columns';
import { User } from '../../users/entities/user.entity';
import { RoutineItem } from './routine-item.entity';

@Entity('routines')
export class Routine {
  @UuidKey() id!: string;
  @Index() @Column({ type: 'uuid' }) userId!: string;
  @Column({ type: 'text' }) name!: string;
  @Column({ type: 'boolean', default: true }) isActive!: boolean;
  @Created() createdAt!: Date;
  @Updated() updatedAt!: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'userId' })
  user?: Relation<User>;

  @OneToMany(() => RoutineItem, (item) => item.routine)
  items?: Relation<RoutineItem>[];
}
