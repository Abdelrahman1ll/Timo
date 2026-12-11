import { Column, Entity, PrimaryColumn } from 'typeorm';
import { Created, varchar } from '../../../database/columns';

/**
 * A file of an update, stored once however many updates use it. It lives in the database
 * because a new deployment of the server replaces the files on its disk.
 */
@Entity('app_update_files')
export class UpdateFile {
  @PrimaryColumn(varchar(64)) hash!: string;
  @Column(varchar(100)) contentType!: string;
  @Column({ type: 'longblob', select: false }) data!: Buffer;
  @Created() createdAt!: Date;
}
