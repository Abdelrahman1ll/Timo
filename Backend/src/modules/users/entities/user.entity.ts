import { Column, Entity, UpdateDateColumn } from 'typeorm';
import { Created, timestamp, UuidKey } from '../../../database/columns';

@Entity('users')
export class User {
  @UuidKey() id!: string;
  @Column({ type: 'text', unique: true }) email!: string;
  @Column({ type: 'text', select: false }) passwordHash?: string;
  @Column({ type: 'text' }) name!: string;
  @Created() createdAt!: Date;
  @UpdateDateColumn({ ...timestamp, select: false }) updatedAt?: Date;
}
