import type { MigrationInterface, QueryRunner } from 'typeorm';

export class Initial1796491451346 implements MigrationInterface {
  name = 'Initial1796491451346';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // Every table inherits this: like the data it replaces, text compares case- and accent-sensitively.
    await queryRunner.query('ALTER DATABASE CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs');
    await queryRunner.query(`
      CREATE TABLE \`users\` (\`id\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`email\` varchar(254) NOT NULL, \`passwordHash\` text NOT NULL, \`name\` text NOT NULL, \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3), UNIQUE INDEX \`IDX_97672ac88f789774dd47f7c8be\` (\`email\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB
    `);
    await queryRunner.query(`
      CREATE TABLE \`devices\` (\`id\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`userId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`installationId\` varchar(100) NOT NULL, \`name\` text NOT NULL, \`platform\` enum ('ANDROID', 'IOS') NOT NULL, \`osVersion\` text NULL, \`appVersion\` text NULL, \`pushToken\` text NULL, \`syncedVersion\` int NOT NULL DEFAULT '0', \`lastSyncAt\` datetime(3) NULL, \`lastSeenAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), \`capabilities\` json NULL, \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3), INDEX \`IDX_e8a5d59f0ac3040395f159507c\` (\`userId\`), UNIQUE INDEX \`IDX_6816e83b013eb048a83ed06b31\` (\`userId\`, \`installationId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB
    `);
    await queryRunner.query(`
      CREATE TABLE \`applications\` (\`id\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`userId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`deviceId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NULL, \`platform\` enum ('ANDROID', 'IOS') NOT NULL, \`appIdentifier\` varchar(255) NOT NULL, \`displayName\` text NOT NULL, \`category\` text NULL, \`isControlled\` tinyint NOT NULL DEFAULT 1, \`blockInFocus\` tinyint NOT NULL DEFAULT 0, \`groupId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NULL, \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3), INDEX \`IDX_90ad8bec24861de0180f638b9c\` (\`userId\`), INDEX \`IDX_a2232e780deec5e04e6f4b8965\` (\`groupId\`), UNIQUE INDEX \`IDX_3a9436f27851a6e5d18080c82d\` (\`userId\`, \`platform\`, \`appIdentifier\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB
    `);
    await queryRunner.query(`
      CREATE TABLE \`app_groups\` (\`id\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`userId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`name\` varchar(60) NOT NULL, \`color\` varchar(7) NOT NULL DEFAULT '#4B4DED', \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3), UNIQUE INDEX \`IDX_44759088ffbb16150d39c07bbb\` (\`userId\`, \`name\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB
    `);
    await queryRunner.query(`
      CREATE TABLE \`limit_exceptions\` (\`id\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`clientId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`limitId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`grantedAt\` datetime(3) NOT NULL, \`expiresAt\` datetime(3) NOT NULL, \`localDate\` varchar(10) NOT NULL, \`reason\` text NULL, INDEX \`IDX_b8f0ad280f9159cae3e7276417\` (\`limitId\`, \`localDate\`), UNIQUE INDEX \`IDX_434627a37f72c08df395994339\` (\`clientId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB
    `);
    await queryRunner.query(`
      CREATE TABLE \`app_limits\` (\`id\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`userId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`scope\` enum ('APP', 'GROUP') NOT NULL, \`applicationId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NULL, \`groupId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NULL, \`dailyMinutes\` int NULL, \`dayOverrides\` json NULL, \`blockWindows\` json NULL, \`allowExceptions\` tinyint NOT NULL DEFAULT 1, \`exceptionMinutes\` int NOT NULL DEFAULT '5', \`maxExceptionsPerDay\` int NOT NULL DEFAULT '3', \`isEnabled\` tinyint NOT NULL DEFAULT 1, \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3), INDEX \`IDX_12cb159c53355673cae6172050\` (\`userId\`), UNIQUE INDEX \`IDX_8d4e2e0e9d501a4806d8d8f07c\` (\`groupId\`), UNIQUE INDEX \`IDX_50d1835f625b0cf2dbc03ae9ea\` (\`applicationId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB
    `);
    await queryRunner.query(`
      CREATE TABLE \`refresh_tokens\` (\`id\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`userId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`deviceId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NULL, \`familyId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`tokenHash\` varchar(64) NOT NULL, \`expiresAt\` datetime(3) NOT NULL, \`usedAt\` datetime(3) NULL, \`revokedAt\` datetime(3) NULL, \`userAgent\` text NULL, \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), INDEX \`IDX_610102b60fea1455310ccd299d\` (\`userId\`), INDEX \`IDX_40e9a8b923a1b3fb4429a5c624\` (\`familyId\`), UNIQUE INDEX \`IDX_c25bc63d248ca90e8dcc1d92d0\` (\`tokenHash\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB
    `);
    await queryRunner.query(`
      CREATE TABLE \`focus_sessions\` (\`id\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`userId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`clientId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`taskId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NULL, \`label\` text NULL, \`plannedMinutes\` int NOT NULL, \`breakMinutes\` int NOT NULL DEFAULT '0', \`actualSeconds\` int NOT NULL DEFAULT '0', \`status\` enum ('RUNNING', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'RUNNING', \`blockedApps\` json NOT NULL DEFAULT (json_array()), \`startedAt\` datetime(3) NOT NULL, \`endedAt\` datetime(3) NULL, \`localDate\` varchar(10) NOT NULL, \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3), INDEX \`IDX_da8fa738093323956dc879d2e1\` (\`userId\`, \`localDate\`), UNIQUE INDEX \`IDX_a3ec19eb14354d0683c504ef40\` (\`userId\`, \`clientId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB
    `);
    await queryRunner.query(`
      CREATE TABLE \`habits\` (\`id\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`userId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`title\` text NOT NULL, \`description\` text NULL, \`color\` varchar(7) NOT NULL DEFAULT '#17B3A3', \`frequency\` enum ('DAILY', 'WEEKLY') NOT NULL DEFAULT 'DAILY', \`days\` json NOT NULL DEFAULT (json_array(1,2,3,4,5,6,7)), \`targetCount\` int NOT NULL DEFAULT '1', \`reminderTime\` text NULL, \`startDate\` text NOT NULL, \`archivedAt\` datetime(3) NULL, \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3), INDEX \`IDX_356d1f144ceadad6942fa17af6\` (\`userId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB
    `);
    await queryRunner.query(`
      CREATE TABLE \`habit_records\` (\`id\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`habitId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`localDate\` varchar(10) NOT NULL, \`count\` int NOT NULL DEFAULT '1', \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3), UNIQUE INDEX \`IDX_04e577f1e2435471e53800e759\` (\`habitId\`, \`localDate\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB
    `);
    await queryRunner.query(`
      CREATE TABLE \`notifications\` (\`id\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`userId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`type\` enum ('TASK', 'ROUTINE', 'HABIT', 'FOCUS', 'LIMIT_WARNING', 'LIMIT_REACHED', 'ANNOUNCEMENT', 'SYSTEM') NOT NULL, \`title\` text NOT NULL, \`body\` text NOT NULL, \`data\` json NULL, \`dedupeKey\` varchar(255) NULL, \`pushedAt\` datetime(3) NULL, \`readAt\` datetime(3) NULL, \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), INDEX \`IDX_21e65af2f4f242d4c85a92aff4\` (\`userId\`, \`createdAt\`), UNIQUE INDEX \`IDX_c62de5d9997d20f505ce779812\` (\`userId\`, \`dedupeKey\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB
    `);
    await queryRunner.query(`
      CREATE TABLE \`notification_deliveries\` (\`id\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`notificationId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`deviceId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`channel\` enum ('LOCAL', 'PUSH') NOT NULL, \`status\` enum ('SCHEDULED', 'SENT', 'DELIVERED', 'OPENED', 'CANCELLED', 'FAILED') NOT NULL, \`providerId\` text NULL, \`error\` text NULL, \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3), INDEX \`IDX_480dc696b3c108f40b394d65fa\` (\`notificationId\`), INDEX \`IDX_43becf3c17b79fff98ff22ad73\` (\`deviceId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB
    `);
    await queryRunner.query(`
      CREATE TABLE \`task_categories\` (\`id\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`userId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`name\` varchar(60) NOT NULL, \`color\` varchar(7) NOT NULL DEFAULT '#4B4DED', \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), UNIQUE INDEX \`IDX_1b18d821bf730bed064ba22b96\` (\`userId\`, \`name\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB
    `);
    await queryRunner.query(`
      CREATE TABLE \`task_completions\` (\`id\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`taskId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`localDate\` varchar(10) NOT NULL, \`skipped\` tinyint NOT NULL DEFAULT 0, \`completedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), UNIQUE INDEX \`IDX_897993ce826a8a8e47fbd681c2\` (\`taskId\`, \`localDate\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB
    `);
    await queryRunner.query(`
      CREATE TABLE \`tasks\` (\`id\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`userId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`categoryId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NULL, \`title\` text NOT NULL, \`description\` text NULL, \`notes\` text NULL, \`date\` varchar(10) NULL, \`startTime\` text NULL, \`dueTime\` text NULL, \`priority\` enum ('LOW', 'MEDIUM', 'HIGH', 'URGENT') NOT NULL DEFAULT 'MEDIUM', \`recurrence\` enum ('NONE', 'DAILY', 'WEEKLY', 'MONTHLY', 'CUSTOM') NOT NULL DEFAULT 'NONE', \`recurrenceDays\` json NOT NULL DEFAULT (json_array()), \`recurrenceEnd\` text NULL, \`completedAt\` datetime(3) NULL, \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3), INDEX \`IDX_cb574f20b350f66b04c47aea0b\` (\`userId\`, \`completedAt\`), INDEX \`IDX_5a8efb63b1395f7317b59f6936\` (\`userId\`, \`date\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB
    `);
    await queryRunner.query(`
      CREATE TABLE \`task_reminders\` (\`id\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`taskId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`offsetMinutes\` int NOT NULL DEFAULT '0', \`isAlarm\` tinyint NOT NULL DEFAULT 0, \`snoozedUntil\` datetime(3) NULL, \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3), INDEX \`IDX_f52a4b71356ef76d7de82334f9\` (\`taskId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB
    `);
    await queryRunner.query(`
      CREATE TABLE \`routines\` (\`id\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`userId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`name\` text NOT NULL, \`isActive\` tinyint NOT NULL DEFAULT 1, \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3), INDEX \`IDX_6ae06dff0a9aad63673a8b48d0\` (\`userId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB
    `);
    await queryRunner.query(`
      CREATE TABLE \`routine_items\` (\`id\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`routineId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`title\` text NOT NULL, \`description\` text NULL, \`startTime\` text NOT NULL, \`endTime\` text NULL, \`days\` json NOT NULL DEFAULT (json_array(1,2,3,4,5,6,7)), \`reminderOffset\` int NULL, \`createdAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3), INDEX \`IDX_af37cd27e2cfadbd37abce4f80\` (\`routineId\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB
    `);
    await queryRunner.query(`
      CREATE TABLE \`routine_item_completions\` (\`id\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`itemId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`localDate\` varchar(10) NOT NULL, \`completedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3), UNIQUE INDEX \`IDX_d76ae381fe68307175931a28c1\` (\`itemId\`, \`localDate\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB
    `);
    await queryRunner.query(`
      CREATE TABLE \`user_settings\` (\`userId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`timezone\` varchar(64) NOT NULL DEFAULT 'UTC', \`language\` varchar(8) NOT NULL DEFAULT 'en', \`theme\` varchar(10) NOT NULL DEFAULT 'system', \`weekStartsOn\` int NOT NULL DEFAULT '1', \`notificationsEnabled\` tinyint NOT NULL DEFAULT 1, \`soundEnabled\` tinyint NOT NULL DEFAULT 1, \`vibrationEnabled\` tinyint NOT NULL DEFAULT 1, \`taskReminders\` tinyint NOT NULL DEFAULT 1, \`routineReminders\` tinyint NOT NULL DEFAULT 1, \`habitReminders\` tinyint NOT NULL DEFAULT 1, \`limitWarnings\` tinyint NOT NULL DEFAULT 1, \`announcements\` tinyint NOT NULL DEFAULT 1, \`limitWarningPercent\` int NOT NULL DEFAULT '80', \`snoozeMinutes\` int NOT NULL DEFAULT '10', \`focusMinutes\` int NOT NULL DEFAULT '25', \`shortBreakMinutes\` int NOT NULL DEFAULT '5', \`longBreakMinutes\` int NOT NULL DEFAULT '15', \`sessionsBeforeLong\` int NOT NULL DEFAULT '4', \`dailyFocusGoalMinutes\` int NOT NULL DEFAULT '120', \`dailyScreenGoalMinutes\` int NOT NULL DEFAULT '180', \`focusAllowedApps\` json NOT NULL DEFAULT (json_array()), \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3), PRIMARY KEY (\`userId\`)) ENGINE=InnoDB
    `);
    await queryRunner.query(`
      CREATE TABLE \`sync_states\` (\`userId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`version\` int NOT NULL DEFAULT '1', \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3), PRIMARY KEY (\`userId\`)) ENGINE=InnoDB
    `);
    await queryRunner.query(`
      CREATE TABLE \`usage_records\` (\`id\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`userId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`deviceId\` varchar(36) CHARACTER SET ascii COLLATE ascii_general_ci NOT NULL, \`appIdentifier\` varchar(255) NOT NULL, \`appName\` text NOT NULL, \`localDate\` varchar(10) NOT NULL, \`durationSec\` int NOT NULL, \`launchCount\` int NOT NULL DEFAULT '0', \`updatedAt\` datetime(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3), INDEX \`IDX_616c0905b693c0062eb02b5b41\` (\`userId\`, \`localDate\`), UNIQUE INDEX \`IDX_3fd10e6f46d90a061ad7acfaf4\` (\`deviceId\`, \`appIdentifier\`, \`localDate\`), PRIMARY KEY (\`id\`)) ENGINE=InnoDB
    `);
    await queryRunner.query(`
      ALTER TABLE \`devices\` ADD CONSTRAINT \`FK_e8a5d59f0ac3040395f159507c6\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`applications\` ADD CONSTRAINT \`FK_90ad8bec24861de0180f638b9cc\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`applications\` ADD CONSTRAINT \`FK_68a034da522db864f9281a90b04\` FOREIGN KEY (\`deviceId\`) REFERENCES \`devices\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`applications\` ADD CONSTRAINT \`FK_a2232e780deec5e04e6f4b8965c\` FOREIGN KEY (\`groupId\`) REFERENCES \`app_groups\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`app_groups\` ADD CONSTRAINT \`FK_684d06c01fac1c89d9e0f6dd8a7\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`limit_exceptions\` ADD CONSTRAINT \`FK_435cb335556e6583dd1e0819b6b\` FOREIGN KEY (\`limitId\`) REFERENCES \`app_limits\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`app_limits\` ADD CONSTRAINT \`FK_12cb159c53355673cae61720502\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`app_limits\` ADD CONSTRAINT \`FK_50d1835f625b0cf2dbc03ae9ea0\` FOREIGN KEY (\`applicationId\`) REFERENCES \`applications\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`app_limits\` ADD CONSTRAINT \`FK_8d4e2e0e9d501a4806d8d8f07cb\` FOREIGN KEY (\`groupId\`) REFERENCES \`app_groups\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`refresh_tokens\` ADD CONSTRAINT \`FK_610102b60fea1455310ccd299de\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`refresh_tokens\` ADD CONSTRAINT \`FK_9769b295a8d670435ce210ba158\` FOREIGN KEY (\`deviceId\`) REFERENCES \`devices\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`focus_sessions\` ADD CONSTRAINT \`FK_594b78551959c1b3ed60b45366b\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`habits\` ADD CONSTRAINT \`FK_356d1f144ceadad6942fa17af64\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`habit_records\` ADD CONSTRAINT \`FK_4a98559c5ebac4f5e08db09bd27\` FOREIGN KEY (\`habitId\`) REFERENCES \`habits\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`notifications\` ADD CONSTRAINT \`FK_692a909ee0fa9383e7859f9b406\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`notification_deliveries\` ADD CONSTRAINT \`FK_480dc696b3c108f40b394d65faf\` FOREIGN KEY (\`notificationId\`) REFERENCES \`notifications\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`notification_deliveries\` ADD CONSTRAINT \`FK_43becf3c17b79fff98ff22ad73c\` FOREIGN KEY (\`deviceId\`) REFERENCES \`devices\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`task_categories\` ADD CONSTRAINT \`FK_3f73b9362653dc3ef5ab109f0b4\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`task_completions\` ADD CONSTRAINT \`FK_a979ec83a30f605167ad4a42a51\` FOREIGN KEY (\`taskId\`) REFERENCES \`tasks\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`tasks\` ADD CONSTRAINT \`FK_166bd96559cb38595d392f75a35\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`tasks\` ADD CONSTRAINT \`FK_8ae9301033f772a42330e917a7d\` FOREIGN KEY (\`categoryId\`) REFERENCES \`task_categories\`(\`id\`) ON DELETE SET NULL ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`task_reminders\` ADD CONSTRAINT \`FK_f52a4b71356ef76d7de82334f94\` FOREIGN KEY (\`taskId\`) REFERENCES \`tasks\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`routines\` ADD CONSTRAINT \`FK_6ae06dff0a9aad63673a8b48d0a\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`routine_items\` ADD CONSTRAINT \`FK_af37cd27e2cfadbd37abce4f80e\` FOREIGN KEY (\`routineId\`) REFERENCES \`routines\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`routine_item_completions\` ADD CONSTRAINT \`FK_6b0ca87ce14acdb34876ae3b786\` FOREIGN KEY (\`itemId\`) REFERENCES \`routine_items\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`user_settings\` ADD CONSTRAINT \`FK_986a2b6d3c05eb4091bb8066f78\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`sync_states\` ADD CONSTRAINT \`FK_cb597f231a2e5d0c3fff1337dfb\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`usage_records\` ADD CONSTRAINT \`FK_26b7c842dadf236757286d0092a\` FOREIGN KEY (\`userId\`) REFERENCES \`users\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
    await queryRunner.query(`
      ALTER TABLE \`usage_records\` ADD CONSTRAINT \`FK_7da0e8602df6cfa94fdf1ab31ae\` FOREIGN KEY (\`deviceId\`) REFERENCES \`devices\`(\`id\`) ON DELETE CASCADE ON UPDATE NO ACTION
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE \`usage_records\` DROP FOREIGN KEY \`FK_7da0e8602df6cfa94fdf1ab31ae\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`usage_records\` DROP FOREIGN KEY \`FK_26b7c842dadf236757286d0092a\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`sync_states\` DROP FOREIGN KEY \`FK_cb597f231a2e5d0c3fff1337dfb\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`user_settings\` DROP FOREIGN KEY \`FK_986a2b6d3c05eb4091bb8066f78\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`routine_item_completions\` DROP FOREIGN KEY \`FK_6b0ca87ce14acdb34876ae3b786\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`routine_items\` DROP FOREIGN KEY \`FK_af37cd27e2cfadbd37abce4f80e\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`routines\` DROP FOREIGN KEY \`FK_6ae06dff0a9aad63673a8b48d0a\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`task_reminders\` DROP FOREIGN KEY \`FK_f52a4b71356ef76d7de82334f94\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`tasks\` DROP FOREIGN KEY \`FK_8ae9301033f772a42330e917a7d\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`tasks\` DROP FOREIGN KEY \`FK_166bd96559cb38595d392f75a35\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`task_completions\` DROP FOREIGN KEY \`FK_a979ec83a30f605167ad4a42a51\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`task_categories\` DROP FOREIGN KEY \`FK_3f73b9362653dc3ef5ab109f0b4\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`notification_deliveries\` DROP FOREIGN KEY \`FK_43becf3c17b79fff98ff22ad73c\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`notification_deliveries\` DROP FOREIGN KEY \`FK_480dc696b3c108f40b394d65faf\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`notifications\` DROP FOREIGN KEY \`FK_692a909ee0fa9383e7859f9b406\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`habit_records\` DROP FOREIGN KEY \`FK_4a98559c5ebac4f5e08db09bd27\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`habits\` DROP FOREIGN KEY \`FK_356d1f144ceadad6942fa17af64\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`focus_sessions\` DROP FOREIGN KEY \`FK_594b78551959c1b3ed60b45366b\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`refresh_tokens\` DROP FOREIGN KEY \`FK_9769b295a8d670435ce210ba158\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`refresh_tokens\` DROP FOREIGN KEY \`FK_610102b60fea1455310ccd299de\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`app_limits\` DROP FOREIGN KEY \`FK_8d4e2e0e9d501a4806d8d8f07cb\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`app_limits\` DROP FOREIGN KEY \`FK_50d1835f625b0cf2dbc03ae9ea0\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`app_limits\` DROP FOREIGN KEY \`FK_12cb159c53355673cae61720502\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`limit_exceptions\` DROP FOREIGN KEY \`FK_435cb335556e6583dd1e0819b6b\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`app_groups\` DROP FOREIGN KEY \`FK_684d06c01fac1c89d9e0f6dd8a7\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`applications\` DROP FOREIGN KEY \`FK_a2232e780deec5e04e6f4b8965c\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`applications\` DROP FOREIGN KEY \`FK_68a034da522db864f9281a90b04\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`applications\` DROP FOREIGN KEY \`FK_90ad8bec24861de0180f638b9cc\`
    `);
    await queryRunner.query(`
      ALTER TABLE \`devices\` DROP FOREIGN KEY \`FK_e8a5d59f0ac3040395f159507c6\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_3fd10e6f46d90a061ad7acfaf4\` ON \`usage_records\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_616c0905b693c0062eb02b5b41\` ON \`usage_records\`
    `);
    await queryRunner.query(`
      DROP TABLE \`usage_records\`
    `);
    await queryRunner.query(`
      DROP TABLE \`sync_states\`
    `);
    await queryRunner.query(`
      DROP TABLE \`user_settings\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_d76ae381fe68307175931a28c1\` ON \`routine_item_completions\`
    `);
    await queryRunner.query(`
      DROP TABLE \`routine_item_completions\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_af37cd27e2cfadbd37abce4f80\` ON \`routine_items\`
    `);
    await queryRunner.query(`
      DROP TABLE \`routine_items\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_6ae06dff0a9aad63673a8b48d0\` ON \`routines\`
    `);
    await queryRunner.query(`
      DROP TABLE \`routines\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_f52a4b71356ef76d7de82334f9\` ON \`task_reminders\`
    `);
    await queryRunner.query(`
      DROP TABLE \`task_reminders\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_5a8efb63b1395f7317b59f6936\` ON \`tasks\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_cb574f20b350f66b04c47aea0b\` ON \`tasks\`
    `);
    await queryRunner.query(`
      DROP TABLE \`tasks\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_897993ce826a8a8e47fbd681c2\` ON \`task_completions\`
    `);
    await queryRunner.query(`
      DROP TABLE \`task_completions\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_1b18d821bf730bed064ba22b96\` ON \`task_categories\`
    `);
    await queryRunner.query(`
      DROP TABLE \`task_categories\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_43becf3c17b79fff98ff22ad73\` ON \`notification_deliveries\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_480dc696b3c108f40b394d65fa\` ON \`notification_deliveries\`
    `);
    await queryRunner.query(`
      DROP TABLE \`notification_deliveries\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_c62de5d9997d20f505ce779812\` ON \`notifications\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_21e65af2f4f242d4c85a92aff4\` ON \`notifications\`
    `);
    await queryRunner.query(`
      DROP TABLE \`notifications\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_04e577f1e2435471e53800e759\` ON \`habit_records\`
    `);
    await queryRunner.query(`
      DROP TABLE \`habit_records\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_356d1f144ceadad6942fa17af6\` ON \`habits\`
    `);
    await queryRunner.query(`
      DROP TABLE \`habits\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_a3ec19eb14354d0683c504ef40\` ON \`focus_sessions\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_da8fa738093323956dc879d2e1\` ON \`focus_sessions\`
    `);
    await queryRunner.query(`
      DROP TABLE \`focus_sessions\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_c25bc63d248ca90e8dcc1d92d0\` ON \`refresh_tokens\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_40e9a8b923a1b3fb4429a5c624\` ON \`refresh_tokens\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_610102b60fea1455310ccd299d\` ON \`refresh_tokens\`
    `);
    await queryRunner.query(`
      DROP TABLE \`refresh_tokens\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_50d1835f625b0cf2dbc03ae9ea\` ON \`app_limits\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_8d4e2e0e9d501a4806d8d8f07c\` ON \`app_limits\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_12cb159c53355673cae6172050\` ON \`app_limits\`
    `);
    await queryRunner.query(`
      DROP TABLE \`app_limits\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_434627a37f72c08df395994339\` ON \`limit_exceptions\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_b8f0ad280f9159cae3e7276417\` ON \`limit_exceptions\`
    `);
    await queryRunner.query(`
      DROP TABLE \`limit_exceptions\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_44759088ffbb16150d39c07bbb\` ON \`app_groups\`
    `);
    await queryRunner.query(`
      DROP TABLE \`app_groups\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_3a9436f27851a6e5d18080c82d\` ON \`applications\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_a2232e780deec5e04e6f4b8965\` ON \`applications\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_90ad8bec24861de0180f638b9c\` ON \`applications\`
    `);
    await queryRunner.query(`
      DROP TABLE \`applications\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_6816e83b013eb048a83ed06b31\` ON \`devices\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_e8a5d59f0ac3040395f159507c\` ON \`devices\`
    `);
    await queryRunner.query(`
      DROP TABLE \`devices\`
    `);
    await queryRunner.query(`
      DROP INDEX \`IDX_97672ac88f789774dd47f7c8be\` ON \`users\`
    `);
    await queryRunner.query(`
      DROP TABLE \`users\`
    `);
  }
}
