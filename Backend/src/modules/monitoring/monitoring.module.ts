import { Module } from '@nestjs/common';
import { FamiliesModule } from '../families/families.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { SessionStore } from './helpers/session-store';
import { MonitoringController } from './monitoring.controller';
import { MonitoringService } from './monitoring.service';

@Module({
  imports: [FamiliesModule, NotificationsModule],
  controllers: [MonitoringController],
  providers: [MonitoringService, SessionStore],
})
export class MonitoringModule {}
