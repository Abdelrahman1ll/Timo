import { MigrationInterface, QueryRunner } from "typeorm";

export class ParentalRules1796493854875 implements MigrationInterface {
    name = 'ParentalRules1796493854875'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE \`parental_rules\` (
                \`id\` varchar(36) CHARACTER SET "ascii" COLLATE "ascii_general_ci" NOT NULL,
                \`memberId\` varchar(36) CHARACTER SET "ascii" COLLATE "ascii_general_ci" NOT NULL,
                \`appIdentifier\` varchar(255) NOT NULL,
                \`appName\` varchar(120) NOT NULL DEFAULT '',
                \`blocked\` tinyint NOT NULL DEFAULT 0,
                \`dailyMinutes\` int NULL,
                \`dayOverrides\` json NULL,
                \`blockWindows\` json NULL,
                \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
                UNIQUE INDEX \`IDX_152630de6fd1fa101849e55dc0\` (\`memberId\`, \`appIdentifier\`),
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
        await queryRunner.query(`
            CREATE TABLE \`child_apps\` (
                \`id\` varchar(36) CHARACTER SET "ascii" COLLATE "ascii_general_ci" NOT NULL,
                \`memberId\` varchar(36) CHARACTER SET "ascii" COLLATE "ascii_general_ci" NOT NULL,
                \`appIdentifier\` varchar(255) NOT NULL,
                \`displayName\` text NOT NULL,
                \`category\` text NULL,
                \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
                UNIQUE INDEX \`IDX_5814b7c0cd0d17101738018115\` (\`memberId\`, \`appIdentifier\`),
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
        await queryRunner.query(`
            ALTER TABLE \`parental_rules\`
            ADD CONSTRAINT \`FK_9e9f3fe67fb728265aa581c2be7\` FOREIGN KEY (\`memberId\`) REFERENCES \`family_members\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`child_apps\`
            ADD CONSTRAINT \`FK_f2f31175ab9bf8c4ade7e109540\` FOREIGN KEY (\`memberId\`) REFERENCES \`family_members\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE \`child_apps\` DROP FOREIGN KEY \`FK_f2f31175ab9bf8c4ade7e109540\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`parental_rules\` DROP FOREIGN KEY \`FK_9e9f3fe67fb728265aa581c2be7\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_5814b7c0cd0d17101738018115\` ON \`child_apps\`
        `);
        await queryRunner.query(`
            DROP TABLE \`child_apps\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_152630de6fd1fa101849e55dc0\` ON \`parental_rules\`
        `);
        await queryRunner.query(`
            DROP TABLE \`parental_rules\`
        `);
    }

}
