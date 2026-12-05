import { Column, Entity, JoinColumn, ManyToOne, Unique, type Relation } from 'typeorm';
import { currentTimestamp, timestamp, uuid, UuidKey, varchar } from '../../../database/columns';
import { RoutineItem } from './routine-item.entity';

@Entity('routine_item_completions')
@Unique(['itemId', 'localDate'])
export class RoutineItemCompletion {
  @UuidKey() id!: string;
  @Column(uuid) itemId!: string;
  @Column(varchar(10)) localDate!: string;
  @Column({ ...timestamp, default: currentTimestamp }) completedAt!: Date;

  @ManyToOne(() => RoutineItem, (item) => item.completions, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'itemId' })
  item?: Relation<RoutineItem>;
}
