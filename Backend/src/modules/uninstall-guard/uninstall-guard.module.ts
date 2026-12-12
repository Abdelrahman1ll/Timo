import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FamilyMember } from '../families/entities/family-member.entity';
import { User } from '../users/entities/user.entity';
import { Device } from '../devices/entities/device.entity';
import { NotificationsModule } from '../notifications/notifications.module';
import { DevicesModule } from '../devices/devices.module';
import { RemovalAuthorization } from './entities/removal-authorization.entity';
import { UninstallGuardController } from './uninstall-guard.controller';
import { UninstallGuardService } from './uninstall-guard.service';

@Module({
  imports: [TypeOrmModule.forFeature([FamilyMember, User, Device, RemovalAuthorization]), NotificationsModule, DevicesModule],
  controllers: [UninstallGuardController],
  providers: [UninstallGuardService],
})
export class UninstallGuardModule {}
