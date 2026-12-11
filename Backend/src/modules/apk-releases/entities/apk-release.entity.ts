import { Column, Entity, PrimaryColumn } from 'typeorm';
import { Created, varchar } from '../../../database/columns';

/** A whole new app, for changes to native code that an over-the-air update cannot carry. */
@Entity('apk_releases')
export class ApkRelease {
  /** Android's version number: a phone installs only a higher one than it has. */
  @PrimaryColumn({ type: 'int' }) versionCode!: number;
  @Column(varchar(40)) versionName!: string;
  @Column({ type: 'int' }) size!: number;
  @Column(varchar(64)) sha256!: string;
  @Column({ type: 'int' }) chunks!: number;
  @Column({ type: 'text', nullable: true }) message!: string | null;
  /** Seconds between one new phone and the next; null lets the server choose, 0 sends to all at once. */
  @Column({ type: 'int', nullable: true }) intervalSeconds!: number | null;
  @Column({ type: 'int', default: 0 }) granted!: number;
  /** Set once the whole file has arrived and was checked; phones hear of it only then. */
  @Column({ type: 'datetime', precision: 3, nullable: true }) publishedAt!: Date | null;
  @Created() createdAt!: Date;
}
