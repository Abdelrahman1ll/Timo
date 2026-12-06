import { Column, Entity, JoinColumn, OneToOne, type Relation } from 'typeorm';
import { timestamp, Updated, uuid, UuidKey, varchar } from '../../../database/columns';
import { User } from '../../users/entities/user.entity';

@Entity('mcp_connections')
export class McpConnection {
  @UuidKey() id!: string;
  @Column({ ...uuid, unique: true }) userId!: string;
  @Column({ ...varchar(120), nullable: true }) clientName!: string | null;
  @Column({ type: 'boolean', default: true }) isEnabled!: boolean;
  @Column({ type: 'int', default: 1 }) tokenVersion!: number;
  @Column({ ...timestamp, nullable: true }) lastUsedAt!: Date | null;
  @Updated() updatedAt!: Date;

  @OneToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'userId' })
  user?: Relation<User>;
}
