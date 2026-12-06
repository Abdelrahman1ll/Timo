import { MigrationInterface, QueryRunner } from 'typeorm';

export class McpActions1796496000000 implements MigrationInterface {
  name = 'McpActions1796496000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE \`mcp_actions\` (
        \`id\` varchar(36) CHARACTER SET "ascii" COLLATE "ascii_general_ci" NOT NULL,
        \`userId\` varchar(36) CHARACTER SET "ascii" COLLATE "ascii_general_ci" NOT NULL,
        \`toolName\` varchar(64) NOT NULL,
        \`summary\` text NOT NULL,
        \`undoPayload\` json NOT NULL,
        \`revertedAt\` datetime(3) NULL,
        \`expiresAt\` datetime(3) NOT NULL,
        \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
        INDEX \`IDX_mcp_actions_userId_expiresAt\` (\`userId\`, \`expiresAt\`),
        PRIMARY KEY (\`id\`)
      ) ENGINE = InnoDB
    `);
    await queryRunner.query(`
      ALTER TABLE \`mcp_actions\`
      ADD CONSTRAINT \`FK_mcp_actions_userId\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`mcp_actions\` DROP FOREIGN KEY \`FK_mcp_actions_userId\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_mcp_actions_userId_expiresAt\` ON \`mcp_actions\`
    `);
    await queryRunner.query(`
      DROP TABLE \`mcp_actions\`
    `);
  }
}
