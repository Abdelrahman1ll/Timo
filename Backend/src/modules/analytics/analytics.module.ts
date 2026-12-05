import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { RemindersModule } from '../reminders/reminders.module';
import { TasksModule } from '../tasks/tasks.module';
import { Habit } from '../habits/entities/habit.entity';
import { FocusSession } from '../focus/entities/focus-session.entity';
import { UsageRecord } from '../usage-tracking/entities/usage-record.entity';
import { AppLimit } from '../app-limits/entities/app-limit.entity';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';

@Module({
  imports: [TypeOrmModule.forFeature([Habit, FocusSession, UsageRecord, AppLimit]), TasksModule, RemindersModule],
  controllers: [AnalyticsController],
  providers: [AnalyticsService],
})
export class AnalyticsModule {}
