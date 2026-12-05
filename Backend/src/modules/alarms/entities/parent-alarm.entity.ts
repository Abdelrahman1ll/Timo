import { Column, Entity, Index, JoinColumn, ManyToOne, type Relation } from 'typeorm';
import { Created, timestamp, uuid, UuidKey, varchar } from '../../../database/columns';
import { FamilyMember } from '../../families/entities/family-member.entity';
import { Task } from '../../tasks/entities/task.entity';

/**
 * An alarm a parent rings on a child's phone, now or later, optionally repeating while a task
 * stays open. Each ring has an index from 0, which the server and the phone name it by.
 */
@Entity('parent_alarms')
export class ParentAlarm {
  @UuidKey() id!: string;
  @Index() @Column(uuid) memberId!: string;
  @Column({ ...uuid, nullable: true }) taskId!: string | null;
  @Column(varchar(120)) title!: string;
  @Column({ type: 'text', nullable: true }) message!: string | null;
  /** When it was first meant to ring. */
  @Column(timestamp) fireAt!: Date;
  /** The next ring; null once there is nothing left to send. */
  @Index() @Column({ ...timestamp, nullable: true }) nextAt!: Date | null;
  @Column({ type: 'int', nullable: true }) repeatMinutes!: number | null;
  @Column({ type: 'int', default: 1 }) maxSends!: number;
  @Column({ type: 'int', default: 0 }) sendCount!: number;
  /** How many rings the child's app has confirmed getting: the latest confirmed index plus one. */
  @Column({ type: 'int', default: 0 }) receivedSends!: number;
  @Column({ ...timestamp, nullable: true }) firstSentAt!: Date | null;
  @Column({ ...timestamp, nullable: true }) lastSentAt!: Date | null;
  @Column({ ...timestamp, nullable: true }) receivedAt!: Date | null;
  @Created() createdAt!: Date;

  /** Disconnecting the child takes the alarms with it. */
  @ManyToOne(() => FamilyMember, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'memberId' })
  member?: Relation<FamilyMember>;

  @ManyToOne(() => Task, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'taskId' })
  task?: Relation<Task> | null;
}
