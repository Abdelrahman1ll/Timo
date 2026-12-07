import type { MigrationInterface, QueryRunner } from 'typeorm';

export class ParentalRuleExtensions1796496400000 implements MigrationInterface {
  name = 'ParentalRuleExtensions1796496400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE `parental_rules` ADD `allowExceptions` tinyint NOT NULL DEFAULT 0');
    await queryRunner.query('ALTER TABLE `parental_rules` ADD `exceptionMinutes` int NOT NULL DEFAULT 5');
    await queryRunner.query('ALTER TABLE `parental_rules` ADD `maxExceptionsPerDay` int NOT NULL DEFAULT 3');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE `parental_rules` DROP COLUMN `maxExceptionsPerDay`');
    await queryRunner.query('ALTER TABLE `parental_rules` DROP COLUMN `exceptionMinutes`');
    await queryRunner.query('ALTER TABLE `parental_rules` DROP COLUMN `allowExceptions`');
  }
}
