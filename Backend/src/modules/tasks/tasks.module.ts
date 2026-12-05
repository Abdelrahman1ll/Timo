import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FamiliesModule } from '../families/families.module';
import { Notification } from '../notifications/entities/notification.entity';
import { NotificationsModule } from '../notifications/notifications.module';
import { CompletionNotifier } from './helpers/completion-notifier.service';
import { Task } from './entities/task.entity';
import { TaskCategory } from './entities/task-category.entity';
import { TaskCompletion } from './entities/task-completion.entity';
import { TaskReminder } from '../reminders/entities/task-reminder.entity';
import { TaskCategoriesController, TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';

@Module({
  imports: [TypeOrmModule.forFeature([Task, TaskCategory, TaskCompletion, TaskReminder, Notification]), FamiliesModule, NotificationsModule],
  controllers: [TasksController, TaskCategoriesController],
  providers: [TasksService, CompletionNotifier],
  exports: [TasksService],
})
export class TasksModule {}
