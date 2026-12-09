import type { MigrationInterface, QueryRunner } from 'typeorm';

export class RemovalAuthorizations1796780000000 implements MigrationInterface {
  name = 'RemovalAuthorizations1796780000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'CREATE TABLE `removal_authorizations` (`id` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, `parentId` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, `childId` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, `deviceId` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, `tokenHash` char(64) CHARACTER SET ascii NOT NULL, `expiresAt` datetime(3) NOT NULL, `consumedAt` datetime(3) NULL, `createdAt` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), UNIQUE INDEX `IDX_removal_authorizations_tokenHash` (`tokenHash`), INDEX `IDX_removal_authorizations_device_expiry` (`deviceId`, `expiresAt`), PRIMARY KEY (`id`)) ENGINE=InnoDB',
    );
    await queryRunner.query('ALTER TABLE `removal_authorizations` ADD CONSTRAINT `FK_removal_authorizations_parent` FOREIGN KEY (`parentId`) REFERENCES `users`(`id`) ON DELETE CASCADE');
    await queryRunner.query('ALTER TABLE `removal_authorizations` ADD CONSTRAINT `FK_removal_authorizations_child` FOREIGN KEY (`childId`) REFERENCES `users`(`id`) ON DELETE CASCADE');
    await queryRunner.query('ALTER TABLE `removal_authorizations` ADD CONSTRAINT `FK_removal_authorizations_device` FOREIGN KEY (`deviceId`) REFERENCES `devices`(`id`) ON DELETE CASCADE');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE `removal_authorizations`');
  }
}
