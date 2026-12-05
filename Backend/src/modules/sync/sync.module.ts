import { Global, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificationsModule } from '../notifications/notifications.module';
import { SyncState } from './entities/sync-state.entity';
import { Device } from '../devices/entities/device.entity';
import { Task } from '../tasks/entities/task.entity';
import { TaskCategory } from '../tasks/entities/task-category.entity';
import { Routine } from '../routines/entities/routine.entity';
import { Habit } from '../habits/entities/habit.entity';
import { Application } from '../applications/entities/application.entity';
import { AppGroup } from '../applications/entities/app-group.entity';
import { AppLimit } from '../app-limits/entities/app-limit.entity';
import { SyncController } from './sync.controller';
import { SyncService } from './sync.service';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([SyncState, Device, Task, TaskCategory, Routine, Habit, Application, AppGroup, AppLimit]), NotificationsModule],
  controllers: [SyncController],
  providers: [SyncService],
  exports: [SyncService],
})
export class SyncModule {}
