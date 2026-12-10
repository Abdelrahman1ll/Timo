import type { MigrationInterface, QueryRunner } from 'typeorm';

export class DeviceHeartbeat1796800000000 implements MigrationInterface {
  name = 'DeviceHeartbeat1796800000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE `devices` ADD `lastHeartbeatAt` datetime(3) NULL, ADD `offlineSince` datetime(3) NULL, ADD `heartbeatTokenHash` varchar(64) NULL',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE `devices` DROP COLUMN `heartbeatTokenHash`, DROP COLUMN `offlineSince`, DROP COLUMN `lastHeartbeatAt`');
  }
}
