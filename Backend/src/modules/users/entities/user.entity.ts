import { Column, Entity, UpdateDateColumn } from 'typeorm';
import { Role } from '../../../common/auth';
import { Created, updated, UuidKey, varchar } from '../../../database/columns';

@Entity('users')
export class User {
  @UuidKey() id!: string;
  @Column({ ...varchar(254), unique: true }) email!: string;
  @Column({ type: 'text', select: false }) passwordHash?: string;
  @Column({ type: 'text' }) name!: string;
  /** Chosen at registration and never changed. */
  @Column({ type: 'enum', enum: Object.values(Role), default: Role.PARENT }) role!: Role;
  @Created() createdAt!: Date;
  @UpdateDateColumn({ ...updated, select: false }) updatedAt?: Date;
}
