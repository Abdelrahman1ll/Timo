import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { Notification } from './entities/notification.entity';
import { NotificationDelivery } from './entities/notification-delivery.entity';
import { Device } from '../devices/entities/device.entity';
import { User } from '../users/entities/user.entity';
import { AdminKeyGuard } from './helpers/admin-key.guard';
import { PushService } from './helpers/push.service';
import { RealtimeGateway } from './helpers/realtime.gateway';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

@Module({
  imports: [TypeOrmModule.forFeature([Notification, NotificationDelivery, Device, User]), JwtModule.register({})],
  controllers: [NotificationsController],
  providers: [NotificationsService, PushService, RealtimeGateway, AdminKeyGuard],
  exports: [NotificationsService],
})
export class NotificationsModule {}
