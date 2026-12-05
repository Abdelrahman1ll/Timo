import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Task } from './entities/task.entity';
import { TaskCategory } from './entities/task-category.entity';
import { TaskCompletion } from './entities/task-completion.entity';
import { TaskReminder } from '../reminders/entities/task-reminder.entity';
import { TaskCategoriesController, TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';

@Module({
  imports: [TypeOrmModule.forFeature([Task, TaskCategory, TaskCompletion, TaskReminder])],
  controllers: [TasksController, TaskCategoriesController],
  providers: [TasksService],
  exports: [TasksService],
})
export class TasksModule {}
