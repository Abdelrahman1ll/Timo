import { MigrationInterface, QueryRunner } from 'typeorm';

export class AdminRole1796496200000 implements MigrationInterface {
  name = 'AdminRole1796496200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`users\`
      MODIFY COLUMN \`role\` enum('PARENT', 'CHILD', 'ADMIN') NOT NULL DEFAULT 'PARENT'
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`users\`
      MODIFY COLUMN \`role\` enum('PARENT', 'CHILD') NOT NULL DEFAULT 'PARENT'
    `);
  }
}
