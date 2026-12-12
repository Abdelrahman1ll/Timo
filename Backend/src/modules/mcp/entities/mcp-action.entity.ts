import { Column, Entity, Index, JoinColumn, ManyToOne, type Relation } from 'typeorm';
import { Created, timestamp, uuid, UuidKey, varchar } from '../../../database/columns';
import { User } from '../../users/entities/user.entity';

export type UndoPayload =
  | { kind: 'none' }
  | { kind: 'delete_task'; taskId: string }
  | { kind: 'set_task_completed'; taskId: string; completed: boolean; date?: string }
  | { kind: 'delete_limit'; limitId: string }
  | { kind: 'restore_limit'; limitId: string; dailyMinutes: number | null; isEnabled: boolean }
  | { kind: 'restore_app'; applicationId: string; isControlled: boolean; blockInFocus: boolean };

@Entity('mcp_actions')
@Index(['userId', 'expiresAt'])
export class McpAction {
  @UuidKey() id!: string;
  @Column(uuid) userId!: string;
  @Column(varchar(64)) toolName!: string;
  @Column({ type: 'text' }) summary!: string;
  @Column({ type: 'json' }) undoPayload!: UndoPayload;
  @Column({ ...timestamp, nullable: true }) revertedAt!: Date | null;
  @Column(timestamp) expiresAt!: Date;
  @Created() createdAt!: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'userId' })
  user?: Relation<User>;
}
