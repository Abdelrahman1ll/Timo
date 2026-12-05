import { Module } from '@nestjs/common';
import { FamiliesModule } from '../families/families.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { TasksModule } from '../tasks/tasks.module';
import { ChildTasksController } from './child-tasks.controller';
import { ChildTasksService } from './child-tasks.service';

@Module({
  imports: [FamiliesModule, TasksModule, NotificationsModule],
  controllers: [ChildTasksController],
  providers: [ChildTasksService],
  exports: [ChildTasksService],
})
export class ChildTasksModule {}
