import { Column, Entity, Index } from 'typeorm';
import { Created, UuidKey, varchar } from '../../../database/columns';

export interface UpdateAsset {
  /** SHA-256 of the file in hex: where it is stored. */
  hash: string;
  /** The name the app knows the asset by. */
  key: string;
  contentType: string;
  fileExtension: string;
}

/** One published version of the app's JavaScript. */
@Entity('app_updates')
@Index('IDX_app_updates_target', ['platform', 'runtimeVersion', 'createdAt'])
export class AppUpdate {
  @UuidKey() id!: string;
  @Column(varchar(10)) platform!: string;
  /** Only an app built with the same native code can run this update. */
  @Column(varchar(100)) runtimeVersion!: string;
  /** 1, 2, 3… counted per platform, so people can say which version a phone has. */
  @Column({ type: 'int' }) number!: number;
  @Column({ type: 'text', nullable: true }) message!: string | null;
  @Column({ type: 'json' }) launchAsset!: UpdateAsset;
  @Column({ type: 'json' }) assets!: UpdateAsset[];
  /** The app config the update was exported with; the app reads it back as its own. */
  @Column({ type: 'json' }) expoClient!: Record<string, unknown>;
  /** Seconds between one new phone and the next; null lets the server choose, 0 sends to all at once. */
  @Column({ type: 'int', nullable: true }) intervalSeconds!: number | null;
  /** How many phones have been given this update. */
  @Column({ type: 'int', default: 0 }) granted!: number;
  @Created() createdAt!: Date;
}
