import { Column, Entity, JoinColumn, OneToMany, OneToOne, type Relation } from 'typeorm';
import { Created, Updated, uuid, UuidKey, varchar } from '../../../database/columns';
import { User } from '../../users/entities/user.entity';
import { FamilyMember } from './family-member.entity';

@Entity('families')
export class Family {
  @UuidKey() id!: string;
  /** Unique through the one-to-one relation below. */
  @Column(uuid) parentId!: string;
  /** Empty until the parent names it. */
  @Column({ ...varchar(80), default: '' }) name!: string;
  @Created() createdAt!: Date;
  @Updated() updatedAt!: Date;

  @OneToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'parentId' })
  parent?: Relation<User>;

  @OneToMany(() => FamilyMember, (member) => member.family)
  members?: Relation<FamilyMember[]>;
}
