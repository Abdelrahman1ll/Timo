import type { MigrationInterface, QueryRunner } from 'typeorm';

export class TaskDueDate1796760000000 implements MigrationInterface {
  name = 'TaskDueDate1796760000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE `tasks` ADD `dueDate` varchar(10) NULL');
    await queryRunner.query('CREATE INDEX `IDX_tasks_user_dueDate` ON `tasks` (`userId`, `dueDate`)');
    await queryRunner.query('UPDATE `tasks` SET `dueDate` = `date` WHERE `date` IS NOT NULL');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX `IDX_tasks_user_dueDate` ON `tasks`');
    await queryRunner.query('ALTER TABLE `tasks` DROP COLUMN `dueDate`');
  }
}
