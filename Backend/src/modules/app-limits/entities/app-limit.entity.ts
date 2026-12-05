import { Column, Entity, Index, JoinColumn, ManyToOne, OneToMany, Unique, type Relation } from 'typeorm';
import { Created, Updated, UuidKey } from '../../../database/columns';
import { AppGroup } from '../../applications/entities/app-group.entity';
import { Application } from '../../applications/entities/application.entity';
import { User } from '../../users/entities/user.entity';
import { LimitException } from './limit-exception.entity';

export const LimitScope = { APP: 'APP', GROUP: 'GROUP' } as const;
export type LimitScope = (typeof LimitScope)[keyof typeof LimitScope];

export interface BlockWindow {
  days: number[];
  start: string;
  end: string;
}

@Entity('app_limits')
@Unique(['applicationId'])
@Unique(['groupId'])
export class AppLimit {
  @UuidKey() id!: string;
  @Index() @Column({ type: 'uuid' }) userId!: string;
  @Column({ type: 'enum', enum: Object.values(LimitScope), enumName: 'limit_scope' }) scope!: LimitScope;
  @Column({ type: 'uuid', nullable: true }) applicationId!: string | null;
  @Column({ type: 'uuid', nullable: true }) groupId!: string | null;
  /** Default minutes per day; null means no time budget (a schedule-only rule). */
  @Column({ type: 'int', nullable: true }) dailyMinutes!: number | null;
  /** Per-weekday overrides, for example {"6": 120, "7": 180}. */
  @Column({ type: 'jsonb', nullable: true }) dayOverrides!: Record<string, number> | null;
  /** Blocked windows; an end earlier than the start runs past midnight. */
  @Column({ type: 'jsonb', nullable: true }) blockWindows!: BlockWindow[] | null;
  @Column({ type: 'boolean', default: true }) allowExceptions!: boolean;
  @Column({ type: 'int', default: 5 }) exceptionMinutes!: number;
  @Column({ type: 'int', default: 3 }) maxExceptionsPerDay!: number;
  @Column({ type: 'boolean', default: true }) isEnabled!: boolean;
  @Created() createdAt!: Date;
  @Updated() updatedAt!: Date;

  @ManyToOne(() => User, { onDelete: 'CASCADE', nullable: false })
  @JoinColumn({ name: 'userId' })
  user?: Relation<User>;

  @ManyToOne(() => Application, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'applicationId' })
  application?: Relation<Application> | null;

  @ManyToOne(() => AppGroup, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'groupId' })
  group?: Relation<AppGroup> | null;

  @OneToMany(() => LimitException, (exception) => exception.limit)
  exceptions?: Relation<LimitException>[];
}
