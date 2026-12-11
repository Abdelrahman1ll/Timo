import { Column, Entity, Index, PrimaryColumn } from 'typeorm';
import { timestamp, varchar } from '../../../database/columns';

/** A phone that has asked for a new APK. */
@Entity('apk_devices')
export class ApkDevice {
  @PrimaryColumn(varchar(64)) clientId!: string;
  /** The version the phone has now. */
  @Column({ type: 'int' }) versionCode!: number;
  /** The newest version this phone was given its turn for. */
  @Column({ type: 'int', nullable: true }) grantedVersionCode!: number | null;
  @Index('IDX_apk_devices_seen')
  @Column(timestamp)
  lastSeenAt!: Date;
}
