import { Column, Entity, Index, PrimaryColumn } from 'typeorm';
import { timestamp, uuid, varchar } from '../../../database/columns';

/** A phone that has asked for updates, known by the id expo-updates makes at install. No account needed. */
@Entity('update_devices')
@Index('IDX_update_devices_target', ['platform', 'runtimeVersion', 'lastSeenAt'])
export class UpdateDevice {
  @PrimaryColumn(varchar(64)) clientId!: string;
  @Column(varchar(10)) platform!: string;
  @Column(varchar(100)) runtimeVersion!: string;
  /** The update the phone is running now, as it reports it. */
  @Column({ ...varchar(36), nullable: true }) currentUpdateId!: string | null;
  /** The newest update this phone was given its turn for. */
  @Column({ ...uuid, nullable: true }) grantedUpdateId!: string | null;
  @Column(timestamp) lastSeenAt!: Date;
}
