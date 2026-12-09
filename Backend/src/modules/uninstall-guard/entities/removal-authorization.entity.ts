import { Column, Entity, Index } from 'typeorm';
import { Created, timestamp, UuidKey, uuid } from '../../../database/columns';

@Entity('removal_authorizations')
@Index('IDX_removal_authorizations_device_expiry', ['deviceId', 'expiresAt'])
export class RemovalAuthorization {
  @UuidKey() id!: string;
  @Column(uuid) parentId!: string;
  @Column(uuid) childId!: string;
  @Column(uuid) deviceId!: string;
  @Column({ type: 'char', length: 64, charset: 'ascii', unique: true }) tokenHash!: string;
  @Column(timestamp) expiresAt!: Date;
  @Column({ ...timestamp, nullable: true }) consumedAt!: Date | null;
  @Created() createdAt!: Date;
}
