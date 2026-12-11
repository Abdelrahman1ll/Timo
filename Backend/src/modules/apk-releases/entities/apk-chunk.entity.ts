import { Column, Entity, PrimaryColumn } from 'typeorm';

/**
 * A piece of an APK. The file is kept in the database in pieces because a deployment replaces the
 * server's disk, and hosting limits how much one request or one row may hold.
 */
@Entity('apk_chunks')
export class ApkChunk {
  @PrimaryColumn({ type: 'int' }) versionCode!: number;
  @PrimaryColumn({ type: 'int', name: 'position' }) position!: number;
  @Column({ type: 'mediumblob' }) data!: Buffer;
}
