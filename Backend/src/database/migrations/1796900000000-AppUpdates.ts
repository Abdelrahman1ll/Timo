import type { MigrationInterface, QueryRunner } from 'typeorm';

export class AppUpdates1796900000000 implements MigrationInterface {
  name = 'AppUpdates1796900000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      "CREATE TABLE `app_updates` (`id` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, `platform` varchar(10) NOT NULL, `runtimeVersion` varchar(100) NOT NULL, `number` int NOT NULL, `message` text NULL, `launchAsset` json NOT NULL, `assets` json NOT NULL, `expoClient` json NOT NULL, `intervalSeconds` int NULL, `granted` int NOT NULL DEFAULT '0', `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), INDEX `IDX_app_updates_target` (`platform`, `runtimeVersion`, `createdAt`), PRIMARY KEY (`id`)) ENGINE=InnoDB",
    );
    await queryRunner.query(
      'CREATE TABLE `app_update_files` (`hash` varchar(64) NOT NULL, `contentType` varchar(100) NOT NULL, `data` longblob NOT NULL, `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), PRIMARY KEY (`hash`)) ENGINE=InnoDB',
    );
    await queryRunner.query(
      'CREATE TABLE `update_devices` (`clientId` varchar(64) NOT NULL, `platform` varchar(10) NOT NULL, `runtimeVersion` varchar(100) NOT NULL, `currentUpdateId` varchar(36) NULL, `grantedUpdateId` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NULL, `lastSeenAt` datetime(3) NOT NULL, INDEX `IDX_update_devices_target` (`platform`, `runtimeVersion`, `lastSeenAt`), PRIMARY KEY (`clientId`)) ENGINE=InnoDB',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE `update_devices`');
    await queryRunner.query('DROP TABLE `app_update_files`');
    await queryRunner.query('DROP TABLE `app_updates`');
  }
}
