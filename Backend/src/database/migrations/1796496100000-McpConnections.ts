import { MigrationInterface, QueryRunner } from 'typeorm';

export class McpConnections1796496100000 implements MigrationInterface {
  name = 'McpConnections1796496100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE \`mcp_connections\` (
        \`id\` varchar(36) CHARACTER SET "ascii" COLLATE "ascii_general_ci" NOT NULL,
        \`userId\` varchar(36) CHARACTER SET "ascii" COLLATE "ascii_general_ci" NOT NULL,
        \`clientName\` varchar(120) NULL,
        \`isEnabled\` tinyint NOT NULL DEFAULT 1,
        \`tokenVersion\` int NOT NULL DEFAULT 1,
        \`lastUsedAt\` datetime(3) NULL,
        \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
        UNIQUE INDEX \`IDX_mcp_connections_userId\` (\`userId\`),
        PRIMARY KEY (\`id\`)
      ) ENGINE = InnoDB
    `);
    await queryRunner.query(`
      ALTER TABLE \`mcp_connections\`
      ADD CONSTRAINT \`FK_mcp_connections_userId\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`mcp_connections\` DROP FOREIGN KEY \`FK_mcp_connections_userId\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_mcp_connections_userId\` ON \`mcp_connections\`
    `);
    await queryRunner.query(`
      DROP TABLE \`mcp_connections\`
    `);
  }
}
