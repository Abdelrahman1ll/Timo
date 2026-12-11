import type { MigrationInterface, QueryRunner } from 'typeorm';

export class TaskAfterTask1796920000000 implements MigrationInterface {
  name = 'TaskAfterTask1796920000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE `tasks` ADD `afterTaskId` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NULL');
    await queryRunner.query('CREATE INDEX `IDX_tasks_afterTaskId` ON `tasks` (`afterTaskId`)');
    await queryRunner.query(
      'ALTER TABLE `tasks` ADD CONSTRAINT `FK_tasks_afterTaskId` FOREIGN KEY (`afterTaskId`) REFERENCES `tasks`(`id`) ON DELETE SET NULL ON UPDATE NO ACTION',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE `tasks` DROP FOREIGN KEY `FK_tasks_afterTaskId`');
    await queryRunner.query('DROP INDEX `IDX_tasks_afterTaskId` ON `tasks`');
    await queryRunner.query('ALTER TABLE `tasks` DROP COLUMN `afterTaskId`');
  }
}
