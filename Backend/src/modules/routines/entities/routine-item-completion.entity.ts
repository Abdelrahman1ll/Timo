import { Column, Entity, JoinColumn, ManyToOne, Unique, type Relation } from 'typeorm';
import { timestamp, UuidKey } from '../../../database/columns';
import { RoutineItem } from './routine-item.entity';

@Entity('routine_item_completions')
@Unique(['itemId', 'localDate'])
export class RoutineItemCompletion {
  @UuidKey() id!: string;
  @Column({ type: 'uuid' }) itemId!: string;
  @Column({ type: 'text' }) localDate!: string;
  @Column({ ...timestamp, default: () => 'now()' }) completedAt!: Date;

  @ManyToOne(() => RoutineItem, (item) => item.completions, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'itemId' })
  item?: Relation<RoutineItem>;
}
