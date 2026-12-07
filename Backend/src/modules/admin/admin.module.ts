import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppLimit } from '../app-limits/entities/app-limit.entity';
import { Application } from '../applications/entities/application.entity';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { Device } from '../devices/entities/device.entity';
import { FocusSession } from '../focus/entities/focus-session.entity';
import { Task } from '../tasks/entities/task.entity';
import { UsageRecord } from '../usage-tracking/entities/usage-record.entity';
import { User } from '../users/entities/user.entity';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  imports: [TypeOrmModule.forFeature([User, Device, Task, FocusSession, UsageRecord, Application, AppLimit]), AuthModule, NotificationsModule],
  controllers: [AdminController],
  providers: [AdminService],
})
export class AdminModule {}
