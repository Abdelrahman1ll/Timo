import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationsModule } from '../notifications/notifications.module';
import { Task } from '../tasks/entities/task.entity';
import { TaskReminder } from './entities/task-reminder.entity';
import { RoutineItem } from '../routines/entities/routine-item.entity';
import { Habit } from '../habits/entities/habit.entity';
import { Device } from '../devices/entities/device.entity';
import { Notification } from '../notifications/entities/notification.entity';
import { ReminderDispatcher } from './helpers/reminder-dispatcher.service';
import { RemindersController } from './reminders.controller';
import { RemindersService } from './reminders.service';

@Module({
  imports: [TypeOrmModule.forFeature([Task, TaskReminder, RoutineItem, Habit, Device, Notification]), NotificationsModule],
  controllers: [RemindersController],
  providers: [RemindersService, ReminderDispatcher],
  exports: [RemindersService],
})
export class RemindersModule {}
