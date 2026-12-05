import { MigrationInterface, QueryRunner } from "typeorm";

export class AssignedTasksAlarms1796494870606 implements MigrationInterface {
    name = 'AssignedTasksAlarms1796494870606'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE \`parent_alarms\` (
                \`id\` varchar(36) CHARACTER SET "ascii" COLLATE "ascii_general_ci" NOT NULL,
                \`memberId\` varchar(36) CHARACTER SET "ascii" COLLATE "ascii_general_ci" NOT NULL,
                \`taskId\` varchar(36) CHARACTER SET "ascii" COLLATE "ascii_general_ci" NULL,
                \`title\` varchar(120) NOT NULL,
                \`message\` text NULL,
                \`fireAt\` datetime(3) NOT NULL,
                \`nextAt\` datetime(3) NULL,
                \`repeatMinutes\` int NULL,
                \`maxSends\` int NOT NULL DEFAULT '1',
                \`sendCount\` int NOT NULL DEFAULT '0',
                \`receivedSends\` int NOT NULL DEFAULT '0',
                \`firstSentAt\` datetime(3) NULL,
                \`lastSentAt\` datetime(3) NULL,
                \`receivedAt\` datetime(3) NULL,
                \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                INDEX \`IDX_2ca4c8d7f573786604ea6f46d5\` (\`memberId\`),
                INDEX \`IDX_43786053a2ad6d756222cdc7ae\` (\`nextAt\`),
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
        await queryRunner.query(`
            ALTER TABLE \`tasks\`
            ADD \`assignedMemberId\` varchar(36) CHARACTER SET "ascii" COLLATE "ascii_general_ci" NULL
        `);
        await queryRunner.query(`
            ALTER TABLE \`notifications\` CHANGE \`type\` \`type\` enum (
                    'TASK',
                    'ROUTINE',
                    'HABIT',
                    'FOCUS',
                    'LIMIT_WARNING',
                    'LIMIT_REACHED',
                    'ANNOUNCEMENT',
                    'SYSTEM',
                    'ALARM'
                ) NOT NULL
        `);
        await queryRunner.query(`
            ALTER TABLE \`tasks\`
            ADD CONSTRAINT \`FK_86810062a75008302cd8421a6d5\` FOREIGN KEY (\`assignedMemberId\`) REFERENCES \`family_members\`(\`id\`) ON DELETE
            SET NULL ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`parent_alarms\`
            ADD CONSTRAINT \`FK_2ca4c8d7f573786604ea6f46d53\` FOREIGN KEY (\`memberId\`) REFERENCES \`family_members\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`parent_alarms\`
            ADD CONSTRAINT \`FK_73e5706a083bd7e3b287022407d\` FOREIGN KEY (\`taskId\`) REFERENCES \`tasks\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE \`parent_alarms\` DROP FOREIGN KEY \`FK_73e5706a083bd7e3b287022407d\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`parent_alarms\` DROP FOREIGN KEY \`FK_2ca4c8d7f573786604ea6f46d53\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`tasks\` DROP FOREIGN KEY \`FK_86810062a75008302cd8421a6d5\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`notifications\` CHANGE \`type\` \`type\` enum (
                    'TASK',
                    'ROUTINE',
                    'HABIT',
                    'FOCUS',
                    'LIMIT_WARNING',
                    'LIMIT_REACHED',
                    'ANNOUNCEMENT',
                    'SYSTEM'
                ) NOT NULL
        `);
        await queryRunner.query(`
            ALTER TABLE \`tasks\` DROP COLUMN \`assignedMemberId\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_43786053a2ad6d756222cdc7ae\` ON \`parent_alarms\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_2ca4c8d7f573786604ea6f46d5\` ON \`parent_alarms\`
        `);
        await queryRunner.query(`
            DROP TABLE \`parent_alarms\`
        `);
    }

}
