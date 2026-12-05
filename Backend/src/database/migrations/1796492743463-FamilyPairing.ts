import { MigrationInterface, QueryRunner } from "typeorm";

export class FamilyPairing1796492743463 implements MigrationInterface {
    name = 'FamilyPairing1796492743463'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE \`families\` (
                \`id\` varchar(36) CHARACTER SET "ascii" COLLATE "ascii_general_ci" NOT NULL,
                \`parentId\` varchar(36) CHARACTER SET "ascii" COLLATE "ascii_general_ci" NOT NULL,
                \`name\` varchar(80) NOT NULL DEFAULT '',
                \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
                UNIQUE INDEX \`REL_970b5f0c43c20cf8513974fe09\` (\`parentId\`),
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
        await queryRunner.query(`
            CREATE TABLE \`family_members\` (
                \`id\` varchar(36) CHARACTER SET "ascii" COLLATE "ascii_general_ci" NOT NULL,
                \`familyId\` varchar(36) CHARACTER SET "ascii" COLLATE "ascii_general_ci" NOT NULL,
                \`childId\` varchar(36) CHARACTER SET "ascii" COLLATE "ascii_general_ci" NOT NULL,
                \`deviceId\` varchar(36) CHARACTER SET "ascii" COLLATE "ascii_general_ci" NULL,
                \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                INDEX \`IDX_8e1c2c602b66f79d1ac89f24d9\` (\`familyId\`),
                UNIQUE INDEX \`REL_ffee46cc23a32c1e93c597786c\` (\`childId\`),
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
        await queryRunner.query(`
            CREATE TABLE \`pairing_codes\` (
                \`id\` varchar(36) CHARACTER SET "ascii" COLLATE "ascii_general_ci" NOT NULL,
                \`familyId\` varchar(36) CHARACTER SET "ascii" COLLATE "ascii_general_ci" NOT NULL,
                \`codeHash\` varchar(64) NOT NULL,
                \`expiresAt\` datetime(3) NOT NULL,
                \`usedAt\` datetime(3) NULL,
                \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                INDEX \`IDX_163af5c01f75514324c136ce30\` (\`familyId\`),
                INDEX \`IDX_d395eb08727252e4f6aefcf63c\` (\`expiresAt\`),
                UNIQUE INDEX \`IDX_597cc017349f387c9632234614\` (\`codeHash\`),
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
        await queryRunner.query(`
            CREATE TABLE \`pairing_requests\` (
                \`id\` varchar(36) CHARACTER SET "ascii" COLLATE "ascii_general_ci" NOT NULL,
                \`familyId\` varchar(36) CHARACTER SET "ascii" COLLATE "ascii_general_ci" NOT NULL,
                \`childId\` varchar(36) CHARACTER SET "ascii" COLLATE "ascii_general_ci" NOT NULL,
                \`deviceId\` varchar(36) CHARACTER SET "ascii" COLLATE "ascii_general_ci" NOT NULL,
                \`status\` enum ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED') NOT NULL DEFAULT 'PENDING',
                \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
                \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
                INDEX \`IDX_162f1a2d0c69f533e88fbf6948\` (\`childId\`),
                INDEX \`IDX_d9318eae27272433e43ebd949a\` (\`familyId\`, \`status\`),
                PRIMARY KEY (\`id\`)
            ) ENGINE = InnoDB
        `);
        await queryRunner.query(`
            ALTER TABLE \`users\`
            ADD \`role\` enum ('PARENT', 'CHILD') NOT NULL DEFAULT 'PARENT'
        `);
        await queryRunner.query(`
            ALTER TABLE \`families\`
            ADD CONSTRAINT \`FK_970b5f0c43c20cf8513974fe092\` FOREIGN KEY (\`parentId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`family_members\`
            ADD CONSTRAINT \`FK_8e1c2c602b66f79d1ac89f24d97\` FOREIGN KEY (\`familyId\`) REFERENCES \`families\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`family_members\`
            ADD CONSTRAINT \`FK_ffee46cc23a32c1e93c597786cf\` FOREIGN KEY (\`childId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`family_members\`
            ADD CONSTRAINT \`FK_238a48d8bb294765fab069fe9dd\` FOREIGN KEY (\`deviceId\`) REFERENCES \`devices\`(\`id\`) ON DELETE
            SET NULL ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`pairing_codes\`
            ADD CONSTRAINT \`FK_163af5c01f75514324c136ce303\` FOREIGN KEY (\`familyId\`) REFERENCES \`families\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`pairing_requests\`
            ADD CONSTRAINT \`FK_7fae300f639d8921b799abf7e4d\` FOREIGN KEY (\`familyId\`) REFERENCES \`families\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`pairing_requests\`
            ADD CONSTRAINT \`FK_162f1a2d0c69f533e88fbf6948c\` FOREIGN KEY (\`childId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE \`pairing_requests\`
            ADD CONSTRAINT \`FK_590ddc457345bff7d6a9c70416a\` FOREIGN KEY (\`deviceId\`) REFERENCES \`devices\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE \`pairing_requests\` DROP FOREIGN KEY \`FK_590ddc457345bff7d6a9c70416a\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`pairing_requests\` DROP FOREIGN KEY \`FK_162f1a2d0c69f533e88fbf6948c\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`pairing_requests\` DROP FOREIGN KEY \`FK_7fae300f639d8921b799abf7e4d\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`pairing_codes\` DROP FOREIGN KEY \`FK_163af5c01f75514324c136ce303\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`family_members\` DROP FOREIGN KEY \`FK_238a48d8bb294765fab069fe9dd\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`family_members\` DROP FOREIGN KEY \`FK_ffee46cc23a32c1e93c597786cf\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`family_members\` DROP FOREIGN KEY \`FK_8e1c2c602b66f79d1ac89f24d97\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`families\` DROP FOREIGN KEY \`FK_970b5f0c43c20cf8513974fe092\`
        `);
        await queryRunner.query(`
            ALTER TABLE \`users\` DROP COLUMN \`role\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_d9318eae27272433e43ebd949a\` ON \`pairing_requests\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_162f1a2d0c69f533e88fbf6948\` ON \`pairing_requests\`
        `);
        await queryRunner.query(`
            DROP TABLE \`pairing_requests\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_597cc017349f387c9632234614\` ON \`pairing_codes\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_d395eb08727252e4f6aefcf63c\` ON \`pairing_codes\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_163af5c01f75514324c136ce30\` ON \`pairing_codes\`
        `);
        await queryRunner.query(`
            DROP TABLE \`pairing_codes\`
        `);
        await queryRunner.query(`
            DROP INDEX \`REL_ffee46cc23a32c1e93c597786c\` ON \`family_members\`
        `);
        await queryRunner.query(`
            DROP INDEX \`IDX_8e1c2c602b66f79d1ac89f24d9\` ON \`family_members\`
        `);
        await queryRunner.query(`
            DROP TABLE \`family_members\`
        `);
        await queryRunner.query(`
            DROP INDEX \`REL_970b5f0c43c20cf8513974fe09\` ON \`families\`
        `);
        await queryRunner.query(`
            DROP TABLE \`families\`
        `);
    }

}
