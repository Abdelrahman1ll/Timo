import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FamiliesModule } from '../families/families.module';
import { Notification } from '../notifications/entities/notification.entity';
import { NotificationsModule } from '../notifications/notifications.module';
import { Task } from '../tasks/entities/task.entity';
import { AlarmsController } from './alarms.controller';
import { AlarmsService } from './alarms.service';
import { ParentAlarm } from './entities/parent-alarm.entity';
import { AlarmDispatcher } from './helpers/alarm-dispatcher.service';

@Module({
  imports: [TypeOrmModule.forFeature([ParentAlarm, Task, Notification]), FamiliesModule, NotificationsModule],
  controllers: [AlarmsController],
  providers: [AlarmsService, AlarmDispatcher],
})
export class AlarmsModule {}
