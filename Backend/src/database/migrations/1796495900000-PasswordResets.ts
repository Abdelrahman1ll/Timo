import { MigrationInterface, QueryRunner } from "typeorm";

export class PasswordResets1796495900000 implements MigrationInterface {
    name = 'PasswordResets1796495900000'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE \`password_resets\` (
                \`id\` varchar(36) CHARACTER SET "ascii" COLLATE "ascii_general_ci" NOT NULL,
                \`userId\` varchar(36) CHARACTER SET "ascii" COLLATE "ascii_general_ci" NOT NULL,
                \`codeHash\` varchar(64) NOT NULL,
                \`expiresAt\` datetime(3) NOT NULL,
                \`attempts\` int NOT NULL DEFAULT '0',
                \`usedAt\` datetime(3) NULL,
                \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                INDEX \`IDX_password_resets_userId\` (\`userId\`),
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
        await queryRunner.query(`
            ALTER TABLE \`password_resets\`
            ADD CONSTRAINT \`FK_password_resets_userId\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE \`password_resets\` DROP FOREIGN KEY \`FK_password_resets_userId\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_password_resets_userId\` ON \`password_resets\`
        `);
        await queryRunner.query(`
            DROP TABLE \`password_resets\`
        `);
    }

}
