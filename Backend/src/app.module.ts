import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { KeepAwake } from './common/keep-awake';
import { validateEnv } from './config/env';
import { AdminModule } from './modules/admin/admin.module';
import { ApkReleasesModule } from './modules/apk-releases/apk-releases.module';
import { AlarmsModule } from './modules/alarms/alarms.module';
import { AnalyticsModule } from './modules/analytics/analytics.module';
import { AppLimitsModule } from './modules/app-limits/app-limits.module';
import { ApplicationsModule } from './modules/applications/applications.module';
import { AuthModule } from './modules/auth/auth.module';
import { ChildReportsModule } from './modules/child-reports/child-reports.module';
import { ChildTasksModule } from './modules/child-tasks/child-tasks.module';
import { DevicesModule } from './modules/devices/devices.module';
import { FamiliesModule } from './modules/families/families.module';
import { FocusModule } from './modules/focus/focus.module';
import { HabitsModule } from './modules/habits/habits.module';
import { HealthModule } from './modules/health/health.module';
import { McpModule } from './modules/mcp/mcp.module';
import { MonitoringModule } from './modules/monitoring/monitoring.module';
import { LandingModule } from './landing/landing.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { PairingModule } from './modules/pairing/pairing.module';
import { RemindersModule } from './modules/reminders/reminders.module';
import { RestrictionsModule } from './modules/restrictions/restrictions.module';
import { RoutinesModule } from './modules/routines/routines.module';
import { SettingsModule } from './modules/settings/settings.module';
import { SyncModule } from './modules/sync/sync.module';
import { TasksModule } from './modules/tasks/tasks.module';
import { UpdatesModule } from './modules/updates/updates.module';
import { UninstallGuardModule } from './modules/uninstall-guard/uninstall-guard.module';
import { UsageTrackingModule } from './modules/usage-tracking/usage-tracking.module';
import { UsersModule } from './modules/users/users.module';
import { DatabaseModule } from './database/database.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ScheduleModule.forRoot(),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 300 }]),
    DatabaseModule,
    AdminModule,
    SettingsModule,
    SyncModule,
    AuthModule,
    UsersModule,
    DevicesModule,
    FamiliesModule,
    PairingModule,
    UninstallGuardModule,
    RestrictionsModule,
    ChildTasksModule,
    AlarmsModule,
    ChildReportsModule,
    MonitoringModule,
    ApplicationsModule,
    AppLimitsModule,
    UsageTrackingModule,
    TasksModule,
    RemindersModule,
    NotificationsModule,
    FocusModule,
    RoutinesModule,
    HabitsModule,
    AnalyticsModule,
    HealthModule,
    McpModule,
    UpdatesModule,
    ApkReleasesModule,
    LandingModule,
  ],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }, KeepAwake],
})
export class AppModule {}
