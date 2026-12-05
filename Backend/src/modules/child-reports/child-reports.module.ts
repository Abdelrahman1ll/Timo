import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ParentAlarm } from '../alarms/entities/parent-alarm.entity';
import { ChildTasksModule } from '../child-tasks/child-tasks.module';
import { FamiliesModule } from '../families/families.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { ParentalRule } from '../restrictions/entities/parental-rule.entity';
import { TasksModule } from '../tasks/tasks.module';
import { UsageRecord } from '../usage-tracking/entities/usage-record.entity';
import { ChildReportsController } from './child-reports.controller';
import { ChildReportsService } from './child-reports.service';

@Module({
  imports: [TypeOrmModule.forFeature([UsageRecord, ParentalRule, ParentAlarm]), FamiliesModule, ChildTasksModule, TasksModule, NotificationsModule],
  controllers: [ChildReportsController],
  providers: [ChildReportsService],
})
export class ChildReportsModule {}
