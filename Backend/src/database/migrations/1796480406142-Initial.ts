import { MigrationInterface, QueryRunner } from "typeorm";

export class Initial1796480406142 implements MigrationInterface {
    name = 'Initial1796480406142'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            CREATE TABLE "users" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "email" text NOT NULL,
                "passwordHash" text NOT NULL,
                "name" text NOT NULL,
                "createdAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                "updatedAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"),
                CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE TYPE "public"."platform" AS ENUM('ANDROID', 'IOS')
        `);
        await queryRunner.query(`
            CREATE TABLE "devices" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "userId" uuid NOT NULL,
                "installationId" text NOT NULL,
                "name" text NOT NULL,
                "platform" "public"."platform" NOT NULL,
                "osVersion" text,
                "appVersion" text,
                "pushToken" text,
                "syncedVersion" integer NOT NULL DEFAULT '0',
                "lastSyncAt" TIMESTAMP(3) WITH TIME ZONE,
                "lastSeenAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                "capabilities" jsonb,
                "createdAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                "updatedAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_6816e83b013eb048a83ed06b312" UNIQUE ("userId", "installationId"),
                CONSTRAINT "PK_b1514758245c12daf43486dd1f0" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_e8a5d59f0ac3040395f159507c" ON "devices" ("userId")
        `);
        await queryRunner.query(`
            CREATE TABLE "applications" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "userId" uuid NOT NULL,
                "deviceId" uuid,
                "platform" "public"."platform" NOT NULL,
                "appIdentifier" text NOT NULL,
                "displayName" text NOT NULL,
                "category" text,
                "isControlled" boolean NOT NULL DEFAULT true,
                "blockInFocus" boolean NOT NULL DEFAULT false,
                "groupId" uuid,
                "createdAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                "updatedAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_3a9436f27851a6e5d18080c82d9" UNIQUE ("userId", "platform", "appIdentifier"),
                CONSTRAINT "PK_938c0a27255637bde919591888f" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_90ad8bec24861de0180f638b9c" ON "applications" ("userId")
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_a2232e780deec5e04e6f4b8965" ON "applications" ("groupId")
        `);
        await queryRunner.query(`
            CREATE TABLE "app_groups" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "userId" uuid NOT NULL,
                "name" text NOT NULL,
                "color" text NOT NULL DEFAULT '#4B4DED',
                "createdAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                "updatedAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_44759088ffbb16150d39c07bbb5" UNIQUE ("userId", "name"),
                CONSTRAINT "PK_3867cc228dc0b06d110d0799d4c" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE TABLE "limit_exceptions" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "clientId" uuid NOT NULL,
                "limitId" uuid NOT NULL,
                "grantedAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL,
                "expiresAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL,
                "localDate" text NOT NULL,
                "reason" text,
                CONSTRAINT "UQ_434627a37f72c08df3959943392" UNIQUE ("clientId"),
                CONSTRAINT "PK_3fd20692092783216e97a549bfe" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_b8f0ad280f9159cae3e7276417" ON "limit_exceptions" ("limitId", "localDate")
        `);
        await queryRunner.query(`
            CREATE TYPE "public"."limit_scope" AS ENUM('APP', 'GROUP')
        `);
        await queryRunner.query(`
            CREATE TABLE "app_limits" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "userId" uuid NOT NULL,
                "scope" "public"."limit_scope" NOT NULL,
                "applicationId" uuid,
                "groupId" uuid,
                "dailyMinutes" integer,
                "dayOverrides" jsonb,
                "blockWindows" jsonb,
                "allowExceptions" boolean NOT NULL DEFAULT true,
                "exceptionMinutes" integer NOT NULL DEFAULT '5',
                "maxExceptionsPerDay" integer NOT NULL DEFAULT '3',
                "isEnabled" boolean NOT NULL DEFAULT true,
                "createdAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                "updatedAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_8d4e2e0e9d501a4806d8d8f07cb" UNIQUE ("groupId"),
                CONSTRAINT "UQ_50d1835f625b0cf2dbc03ae9ea0" UNIQUE ("applicationId"),
                CONSTRAINT "PK_d37c5e92f7a50d05bfe21e2be80" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_12cb159c53355673cae6172050" ON "app_limits" ("userId")
        `);
        await queryRunner.query(`
            CREATE TABLE "refresh_tokens" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "userId" uuid NOT NULL,
                "deviceId" uuid,
                "familyId" uuid NOT NULL,
                "tokenHash" text NOT NULL,
                "expiresAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL,
                "usedAt" TIMESTAMP(3) WITH TIME ZONE,
                "revokedAt" TIMESTAMP(3) WITH TIME ZONE,
                "userAgent" text,
                "createdAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_c25bc63d248ca90e8dcc1d92d06" UNIQUE ("tokenHash"),
                CONSTRAINT "PK_7d8bee0204106019488c4c50ffa" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_610102b60fea1455310ccd299d" ON "refresh_tokens" ("userId")
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_40e9a8b923a1b3fb4429a5c624" ON "refresh_tokens" ("familyId")
        `);
        await queryRunner.query(`
            CREATE TYPE "public"."focus_status" AS ENUM('RUNNING', 'COMPLETED', 'CANCELLED')
        `);
        await queryRunner.query(`
            CREATE TABLE "focus_sessions" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "userId" uuid NOT NULL,
                "clientId" uuid NOT NULL,
                "taskId" uuid,
                "label" text,
                "plannedMinutes" integer NOT NULL,
                "breakMinutes" integer NOT NULL DEFAULT '0',
                "actualSeconds" integer NOT NULL DEFAULT '0',
                "status" "public"."focus_status" NOT NULL DEFAULT 'RUNNING',
                "blockedApps" text array NOT NULL DEFAULT '{}',
                "startedAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL,
                "endedAt" TIMESTAMP(3) WITH TIME ZONE,
                "localDate" text NOT NULL,
                "createdAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                "updatedAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_a3ec19eb14354d0683c504ef404" UNIQUE ("userId", "clientId"),
                CONSTRAINT "PK_44faba56b36d39a3c0966266864" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_da8fa738093323956dc879d2e1" ON "focus_sessions" ("userId", "localDate")
        `);
        await queryRunner.query(`
            CREATE TYPE "public"."habit_frequency" AS ENUM('DAILY', 'WEEKLY')
        `);
        await queryRunner.query(`
            CREATE TABLE "habits" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "userId" uuid NOT NULL,
                "title" text NOT NULL,
                "description" text,
                "color" text NOT NULL DEFAULT '#17B3A3',
                "frequency" "public"."habit_frequency" NOT NULL DEFAULT 'DAILY',
                "days" integer array NOT NULL DEFAULT '{1,2,3,4,5,6,7}',
                "targetCount" integer NOT NULL DEFAULT '1',
                "reminderTime" text,
                "startDate" text NOT NULL,
                "archivedAt" TIMESTAMP(3) WITH TIME ZONE,
                "createdAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                "updatedAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_b3ec33c2d7af69d09fcf4af7e39" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_356d1f144ceadad6942fa17af6" ON "habits" ("userId")
        `);
        await queryRunner.query(`
            CREATE TABLE "habit_records" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "habitId" uuid NOT NULL,
                "localDate" text NOT NULL,
                "count" integer NOT NULL DEFAULT '1',
                "updatedAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_04e577f1e2435471e53800e7599" UNIQUE ("habitId", "localDate"),
                CONSTRAINT "PK_23ff1af219e2213938f63c2d3fd" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE TYPE "public"."notification_type" AS ENUM(
                'TASK',
                'ROUTINE',
                'HABIT',
                'FOCUS',
                'LIMIT_WARNING',
                'LIMIT_REACHED',
                'ANNOUNCEMENT',
                'SYSTEM'
            )
        `);
        await queryRunner.query(`
            CREATE TABLE "notifications" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "userId" uuid NOT NULL,
                "type" "public"."notification_type" NOT NULL,
                "title" text NOT NULL,
                "body" text NOT NULL,
                "data" jsonb,
                "dedupeKey" text,
                "pushedAt" TIMESTAMP(3) WITH TIME ZONE,
                "readAt" TIMESTAMP(3) WITH TIME ZONE,
                "createdAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_c62de5d9997d20f505ce7798129" UNIQUE ("userId", "dedupeKey"),
                CONSTRAINT "PK_6a72c3c0f683f6462415e653c3a" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_21e65af2f4f242d4c85a92aff4" ON "notifications" ("userId", "createdAt")
        `);
        await queryRunner.query(`
            CREATE TYPE "public"."delivery_channel" AS ENUM('LOCAL', 'PUSH')
        `);
        await queryRunner.query(`
            CREATE TYPE "public"."delivery_status" AS ENUM(
                'SCHEDULED',
                'SENT',
                'DELIVERED',
                'OPENED',
                'CANCELLED',
                'FAILED'
            )
        `);
        await queryRunner.query(`
            CREATE TABLE "notification_deliveries" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "notificationId" uuid NOT NULL,
                "deviceId" uuid NOT NULL,
                "channel" "public"."delivery_channel" NOT NULL,
                "status" "public"."delivery_status" NOT NULL,
                "providerId" text,
                "error" text,
                "createdAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                "updatedAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_81daeff81f237bd384f7cfc4a4c" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_480dc696b3c108f40b394d65fa" ON "notification_deliveries" ("notificationId")
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_43becf3c17b79fff98ff22ad73" ON "notification_deliveries" ("deviceId")
        `);
        await queryRunner.query(`
            CREATE TABLE "task_categories" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "userId" uuid NOT NULL,
                "name" text NOT NULL,
                "color" text NOT NULL DEFAULT '#4B4DED',
                "createdAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_1b18d821bf730bed064ba22b96e" UNIQUE ("userId", "name"),
                CONSTRAINT "PK_40776b70c03a33e93c8c0165f87" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE TABLE "task_completions" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "taskId" uuid NOT NULL,
                "localDate" text NOT NULL,
                "skipped" boolean NOT NULL DEFAULT false,
                "completedAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_897993ce826a8a8e47fbd681c2a" UNIQUE ("taskId", "localDate"),
                CONSTRAINT "PK_c9c25215a82514668ab1d72a04d" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE TYPE "public"."task_priority" AS ENUM('LOW', 'MEDIUM', 'HIGH', 'URGENT')
        `);
        await queryRunner.query(`
            CREATE TYPE "public"."recurrence_type" AS ENUM('NONE', 'DAILY', 'WEEKLY', 'MONTHLY', 'CUSTOM')
        `);
        await queryRunner.query(`
            CREATE TABLE "tasks" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "userId" uuid NOT NULL,
                "categoryId" uuid,
                "title" text NOT NULL,
                "description" text,
                "notes" text,
                "date" text,
                "startTime" text,
                "dueTime" text,
                "priority" "public"."task_priority" NOT NULL DEFAULT 'MEDIUM',
                "recurrence" "public"."recurrence_type" NOT NULL DEFAULT 'NONE',
                "recurrenceDays" integer array NOT NULL DEFAULT '{}',
                "recurrenceEnd" text,
                "completedAt" TIMESTAMP(3) WITH TIME ZONE,
                "createdAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                "updatedAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_8d12ff38fcc62aaba2cab748772" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_cb574f20b350f66b04c47aea0b" ON "tasks" ("userId", "completedAt")
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_5a8efb63b1395f7317b59f6936" ON "tasks" ("userId", "date")
        `);
        await queryRunner.query(`
            CREATE TABLE "task_reminders" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "taskId" uuid NOT NULL,
                "offsetMinutes" integer NOT NULL DEFAULT '0',
                "isAlarm" boolean NOT NULL DEFAULT false,
                "snoozedUntil" TIMESTAMP(3) WITH TIME ZONE,
                "createdAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                "updatedAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_5a889415fd9055ec0845bc9bd29" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_f52a4b71356ef76d7de82334f9" ON "task_reminders" ("taskId")
        `);
        await queryRunner.query(`
            CREATE TABLE "routines" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "userId" uuid NOT NULL,
                "name" text NOT NULL,
                "isActive" boolean NOT NULL DEFAULT true,
                "createdAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                "updatedAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_6847e8f0f74e65a6f10409dee9f" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_6ae06dff0a9aad63673a8b48d0" ON "routines" ("userId")
        `);
        await queryRunner.query(`
            CREATE TABLE "routine_items" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "routineId" uuid NOT NULL,
                "title" text NOT NULL,
                "description" text,
                "startTime" text NOT NULL,
                "endTime" text,
                "days" integer array NOT NULL DEFAULT '{1,2,3,4,5,6,7}',
                "reminderOffset" integer,
                "createdAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                "updatedAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_4bb4d760d0e3461f99b2a8c3f7b" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_af37cd27e2cfadbd37abce4f80" ON "routine_items" ("routineId")
        `);
        await queryRunner.query(`
            CREATE TABLE "routine_item_completions" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "itemId" uuid NOT NULL,
                "localDate" text NOT NULL,
                "completedAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_d76ae381fe68307175931a28c1a" UNIQUE ("itemId", "localDate"),
                CONSTRAINT "PK_ad736a77f0d15d1a3a326c2b7b1" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE TABLE "user_settings" (
                "userId" uuid NOT NULL,
                "timezone" text NOT NULL DEFAULT 'UTC',
                "language" text NOT NULL DEFAULT 'en',
                "theme" text NOT NULL DEFAULT 'system',
                "weekStartsOn" integer NOT NULL DEFAULT '1',
                "notificationsEnabled" boolean NOT NULL DEFAULT true,
                "soundEnabled" boolean NOT NULL DEFAULT true,
                "vibrationEnabled" boolean NOT NULL DEFAULT true,
                "taskReminders" boolean NOT NULL DEFAULT true,
                "routineReminders" boolean NOT NULL DEFAULT true,
                "habitReminders" boolean NOT NULL DEFAULT true,
                "limitWarnings" boolean NOT NULL DEFAULT true,
                "announcements" boolean NOT NULL DEFAULT true,
                "limitWarningPercent" integer NOT NULL DEFAULT '80',
                "snoozeMinutes" integer NOT NULL DEFAULT '10',
                "focusMinutes" integer NOT NULL DEFAULT '25',
                "shortBreakMinutes" integer NOT NULL DEFAULT '5',
                "longBreakMinutes" integer NOT NULL DEFAULT '15',
                "sessionsBeforeLong" integer NOT NULL DEFAULT '4',
                "dailyFocusGoalMinutes" integer NOT NULL DEFAULT '120',
                "dailyScreenGoalMinutes" integer NOT NULL DEFAULT '180',
                "focusAllowedApps" text array NOT NULL DEFAULT '{}',
                "updatedAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_986a2b6d3c05eb4091bb8066f78" PRIMARY KEY ("userId")
            )
        `);
        await queryRunner.query(`
            CREATE TABLE "sync_states" (
                "userId" uuid NOT NULL,
                "version" integer NOT NULL DEFAULT '1',
                "updatedAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "PK_cb597f231a2e5d0c3fff1337dfb" PRIMARY KEY ("userId")
            )
        `);
        await queryRunner.query(`
            CREATE TABLE "usage_records" (
                "id" uuid NOT NULL DEFAULT gen_random_uuid(),
                "userId" uuid NOT NULL,
                "deviceId" uuid NOT NULL,
                "appIdentifier" text NOT NULL,
                "appName" text NOT NULL,
                "localDate" text NOT NULL,
                "durationSec" integer NOT NULL,
                "launchCount" integer NOT NULL DEFAULT '0',
                "updatedAt" TIMESTAMP(3) WITH TIME ZONE NOT NULL DEFAULT now(),
                CONSTRAINT "UQ_3fd10e6f46d90a061ad7acfaf42" UNIQUE ("deviceId", "appIdentifier", "localDate"),
                CONSTRAINT "PK_e511cf9f7dc53851569f87467a5" PRIMARY KEY ("id")
            )
        `);
        await queryRunner.query(`
            CREATE INDEX "IDX_616c0905b693c0062eb02b5b41" ON "usage_records" ("userId", "localDate")
        `);
        await queryRunner.query(`
            ALTER TABLE "devices"
            ADD CONSTRAINT "FK_e8a5d59f0ac3040395f159507c6" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "applications"
            ADD CONSTRAINT "FK_90ad8bec24861de0180f638b9cc" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "applications"
            ADD CONSTRAINT "FK_68a034da522db864f9281a90b04" FOREIGN KEY ("deviceId") REFERENCES "devices"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "applications"
            ADD CONSTRAINT "FK_a2232e780deec5e04e6f4b8965c" FOREIGN KEY ("groupId") REFERENCES "app_groups"("id") ON DELETE
            SET NULL ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "app_groups"
            ADD CONSTRAINT "FK_684d06c01fac1c89d9e0f6dd8a7" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "limit_exceptions"
            ADD CONSTRAINT "FK_435cb335556e6583dd1e0819b6b" FOREIGN KEY ("limitId") REFERENCES "app_limits"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "app_limits"
            ADD CONSTRAINT "FK_12cb159c53355673cae61720502" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "app_limits"
            ADD CONSTRAINT "FK_50d1835f625b0cf2dbc03ae9ea0" FOREIGN KEY ("applicationId") REFERENCES "applications"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "app_limits"
            ADD CONSTRAINT "FK_8d4e2e0e9d501a4806d8d8f07cb" FOREIGN KEY ("groupId") REFERENCES "app_groups"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "refresh_tokens"
            ADD CONSTRAINT "FK_610102b60fea1455310ccd299de" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "refresh_tokens"
            ADD CONSTRAINT "FK_9769b295a8d670435ce210ba158" FOREIGN KEY ("deviceId") REFERENCES "devices"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "focus_sessions"
            ADD CONSTRAINT "FK_594b78551959c1b3ed60b45366b" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "habits"
            ADD CONSTRAINT "FK_356d1f144ceadad6942fa17af64" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "habit_records"
            ADD CONSTRAINT "FK_4a98559c5ebac4f5e08db09bd27" FOREIGN KEY ("habitId") REFERENCES "habits"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "notifications"
            ADD CONSTRAINT "FK_692a909ee0fa9383e7859f9b406" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "notification_deliveries"
            ADD CONSTRAINT "FK_480dc696b3c108f40b394d65faf" FOREIGN KEY ("notificationId") REFERENCES "notifications"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "notification_deliveries"
            ADD CONSTRAINT "FK_43becf3c17b79fff98ff22ad73c" FOREIGN KEY ("deviceId") REFERENCES "devices"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "task_categories"
            ADD CONSTRAINT "FK_3f73b9362653dc3ef5ab109f0b4" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "task_completions"
            ADD CONSTRAINT "FK_a979ec83a30f605167ad4a42a51" FOREIGN KEY ("taskId") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "tasks"
            ADD CONSTRAINT "FK_166bd96559cb38595d392f75a35" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "tasks"
            ADD CONSTRAINT "FK_8ae9301033f772a42330e917a7d" FOREIGN KEY ("categoryId") REFERENCES "task_categories"("id") ON DELETE
            SET NULL ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "task_reminders"
            ADD CONSTRAINT "FK_f52a4b71356ef76d7de82334f94" FOREIGN KEY ("taskId") REFERENCES "tasks"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "routines"
            ADD CONSTRAINT "FK_6ae06dff0a9aad63673a8b48d0a" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "routine_items"
            ADD CONSTRAINT "FK_af37cd27e2cfadbd37abce4f80e" FOREIGN KEY ("routineId") REFERENCES "routines"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "routine_item_completions"
            ADD CONSTRAINT "FK_6b0ca87ce14acdb34876ae3b786" FOREIGN KEY ("itemId") REFERENCES "routine_items"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "user_settings"
            ADD CONSTRAINT "FK_986a2b6d3c05eb4091bb8066f78" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "sync_states"
            ADD CONSTRAINT "FK_cb597f231a2e5d0c3fff1337dfb" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "usage_records"
            ADD CONSTRAINT "FK_26b7c842dadf236757286d0092a" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
        await queryRunner.query(`
            ALTER TABLE "usage_records"
            ADD CONSTRAINT "FK_7da0e8602df6cfa94fdf1ab31ae" FOREIGN KEY ("deviceId") REFERENCES "devices"("id") ON DELETE CASCADE ON UPDATE NO ACTION
        `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`
            ALTER TABLE "usage_records" DROP CONSTRAINT "FK_7da0e8602df6cfa94fdf1ab31ae"
        `);
        await queryRunner.query(`
            ALTER TABLE "usage_records" DROP CONSTRAINT "FK_26b7c842dadf236757286d0092a"
        `);
        await queryRunner.query(`
            ALTER TABLE "sync_states" DROP CONSTRAINT "FK_cb597f231a2e5d0c3fff1337dfb"
        `);
        await queryRunner.query(`
            ALTER TABLE "user_settings" DROP CONSTRAINT "FK_986a2b6d3c05eb4091bb8066f78"
        `);
        await queryRunner.query(`
            ALTER TABLE "routine_item_completions" DROP CONSTRAINT "FK_6b0ca87ce14acdb34876ae3b786"
        `);
        await queryRunner.query(`
            ALTER TABLE "routine_items" DROP CONSTRAINT "FK_af37cd27e2cfadbd37abce4f80e"
        `);
        await queryRunner.query(`
            ALTER TABLE "routines" DROP CONSTRAINT "FK_6ae06dff0a9aad63673a8b48d0a"
        `);
        await queryRunner.query(`
            ALTER TABLE "task_reminders" DROP CONSTRAINT "FK_f52a4b71356ef76d7de82334f94"
        `);
        await queryRunner.query(`
            ALTER TABLE "tasks" DROP CONSTRAINT "FK_8ae9301033f772a42330e917a7d"
        `);
        await queryRunner.query(`
            ALTER TABLE "tasks" DROP CONSTRAINT "FK_166bd96559cb38595d392f75a35"
        `);
        await queryRunner.query(`
            ALTER TABLE "task_completions" DROP CONSTRAINT "FK_a979ec83a30f605167ad4a42a51"
        `);
        await queryRunner.query(`
            ALTER TABLE "task_categories" DROP CONSTRAINT "FK_3f73b9362653dc3ef5ab109f0b4"
        `);
        await queryRunner.query(`
            ALTER TABLE "notification_deliveries" DROP CONSTRAINT "FK_43becf3c17b79fff98ff22ad73c"
        `);
        await queryRunner.query(`
            ALTER TABLE "notification_deliveries" DROP CONSTRAINT "FK_480dc696b3c108f40b394d65faf"
        `);
        await queryRunner.query(`
            ALTER TABLE "notifications" DROP CONSTRAINT "FK_692a909ee0fa9383e7859f9b406"
        `);
        await queryRunner.query(`
            ALTER TABLE "habit_records" DROP CONSTRAINT "FK_4a98559c5ebac4f5e08db09bd27"
        `);
        await queryRunner.query(`
            ALTER TABLE "habits" DROP CONSTRAINT "FK_356d1f144ceadad6942fa17af64"
        `);
        await queryRunner.query(`
            ALTER TABLE "focus_sessions" DROP CONSTRAINT "FK_594b78551959c1b3ed60b45366b"
        `);
        await queryRunner.query(`
            ALTER TABLE "refresh_tokens" DROP CONSTRAINT "FK_9769b295a8d670435ce210ba158"
        `);
        await queryRunner.query(`
            ALTER TABLE "refresh_tokens" DROP CONSTRAINT "FK_610102b60fea1455310ccd299de"
        `);
        await queryRunner.query(`
            ALTER TABLE "app_limits" DROP CONSTRAINT "FK_8d4e2e0e9d501a4806d8d8f07cb"
        `);
        await queryRunner.query(`
            ALTER TABLE "app_limits" DROP CONSTRAINT "FK_50d1835f625b0cf2dbc03ae9ea0"
        `);
        await queryRunner.query(`
            ALTER TABLE "app_limits" DROP CONSTRAINT "FK_12cb159c53355673cae61720502"
        `);
        await queryRunner.query(`
            ALTER TABLE "limit_exceptions" DROP CONSTRAINT "FK_435cb335556e6583dd1e0819b6b"
        `);
        await queryRunner.query(`
            ALTER TABLE "app_groups" DROP CONSTRAINT "FK_684d06c01fac1c89d9e0f6dd8a7"
        `);
        await queryRunner.query(`
            ALTER TABLE "applications" DROP CONSTRAINT "FK_a2232e780deec5e04e6f4b8965c"
        `);
        await queryRunner.query(`
            ALTER TABLE "applications" DROP CONSTRAINT "FK_68a034da522db864f9281a90b04"
        `);
        await queryRunner.query(`
            ALTER TABLE "applications" DROP CONSTRAINT "FK_90ad8bec24861de0180f638b9cc"
        `);
        await queryRunner.query(`
            ALTER TABLE "devices" DROP CONSTRAINT "FK_e8a5d59f0ac3040395f159507c6"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_616c0905b693c0062eb02b5b41"
        `);
        await queryRunner.query(`
            DROP TABLE "usage_records"
        `);
        await queryRunner.query(`
            DROP TABLE "sync_states"
        `);
        await queryRunner.query(`
            DROP TABLE "user_settings"
        `);
        await queryRunner.query(`
            DROP TABLE "routine_item_completions"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_af37cd27e2cfadbd37abce4f80"
        `);
        await queryRunner.query(`
            DROP TABLE "routine_items"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_6ae06dff0a9aad63673a8b48d0"
        `);
        await queryRunner.query(`
            DROP TABLE "routines"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_f52a4b71356ef76d7de82334f9"
        `);
        await queryRunner.query(`
            DROP TABLE "task_reminders"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_5a8efb63b1395f7317b59f6936"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_cb574f20b350f66b04c47aea0b"
        `);
        await queryRunner.query(`
            DROP TABLE "tasks"
        `);
        await queryRunner.query(`
            DROP TYPE "public"."recurrence_type"
        `);
        await queryRunner.query(`
            DROP TYPE "public"."task_priority"
        `);
        await queryRunner.query(`
            DROP TABLE "task_completions"
        `);
        await queryRunner.query(`
            DROP TABLE "task_categories"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_43becf3c17b79fff98ff22ad73"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_480dc696b3c108f40b394d65fa"
        `);
        await queryRunner.query(`
            DROP TABLE "notification_deliveries"
        `);
        await queryRunner.query(`
            DROP TYPE "public"."delivery_status"
        `);
        await queryRunner.query(`
            DROP TYPE "public"."delivery_channel"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_21e65af2f4f242d4c85a92aff4"
        `);
        await queryRunner.query(`
            DROP TABLE "notifications"
        `);
        await queryRunner.query(`
            DROP TYPE "public"."notification_type"
        `);
        await queryRunner.query(`
            DROP TABLE "habit_records"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_356d1f144ceadad6942fa17af6"
        `);
        await queryRunner.query(`
            DROP TABLE "habits"
        `);
        await queryRunner.query(`
            DROP TYPE "public"."habit_frequency"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_da8fa738093323956dc879d2e1"
        `);
        await queryRunner.query(`
            DROP TABLE "focus_sessions"
        `);
        await queryRunner.query(`
            DROP TYPE "public"."focus_status"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_40e9a8b923a1b3fb4429a5c624"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_610102b60fea1455310ccd299d"
        `);
        await queryRunner.query(`
            DROP TABLE "refresh_tokens"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_12cb159c53355673cae6172050"
        `);
        await queryRunner.query(`
            DROP TABLE "app_limits"
        `);
        await queryRunner.query(`
            DROP TYPE "public"."limit_scope"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_b8f0ad280f9159cae3e7276417"
        `);
        await queryRunner.query(`
            DROP TABLE "limit_exceptions"
        `);
        await queryRunner.query(`
            DROP TABLE "app_groups"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_a2232e780deec5e04e6f4b8965"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_90ad8bec24861de0180f638b9c"
        `);
        await queryRunner.query(`
            DROP TABLE "applications"
        `);
        await queryRunner.query(`
            DROP INDEX "public"."IDX_e8a5d59f0ac3040395f159507c"
        `);
        await queryRunner.query(`
            DROP TABLE "devices"
        `);
        await queryRunner.query(`
            DROP TYPE "public"."platform"
        `);
        await queryRunner.query(`
            DROP TABLE "users"
        `);
    }

}
