import type { MigrationInterface, QueryRunner } from 'typeorm';

export class ChildAppSource1796496300000 implements MigrationInterface {
  name = 'ChildAppSource1796496300000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE `child_apps` ADD `isSystem` tinyint NOT NULL DEFAULT 0');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE `child_apps` DROP COLUMN `isSystem`');
  }
}
