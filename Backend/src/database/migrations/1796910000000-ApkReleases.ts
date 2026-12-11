import type { MigrationInterface, QueryRunner } from 'typeorm';

export class ApkReleases1796910000000 implements MigrationInterface {
  name = 'ApkReleases1796910000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      "CREATE TABLE `apk_releases` (`versionCode` int NOT NULL, `versionName` varchar(40) NOT NULL, `size` int NOT NULL, `sha256` varchar(64) NOT NULL, `chunks` int NOT NULL, `message` text NULL, `intervalSeconds` int NULL, `granted` int NOT NULL DEFAULT '0', `publishedAt` datetime(3) NULL, `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), PRIMARY KEY (`versionCode`)) ENGINE=InnoDB",
    );
    await queryRunner.query(
      'CREATE TABLE `apk_chunks` (`versionCode` int NOT NULL, `position` int NOT NULL, `data` mediumblob NOT NULL, PRIMARY KEY (`versionCode`, `position`)) ENGINE=InnoDB',
    );
    await queryRunner.query(
      'CREATE TABLE `apk_devices` (`clientId` varchar(64) NOT NULL, `versionCode` int NOT NULL, `grantedVersionCode` int NULL, `lastSeenAt` datetime(3) NOT NULL, INDEX `IDX_apk_devices_seen` (`lastSeenAt`), PRIMARY KEY (`clientId`)) ENGINE=InnoDB',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE `apk_devices`');
    await queryRunner.query('DROP TABLE `apk_chunks`');
    await queryRunner.query('DROP TABLE `apk_releases`');
  }
}
