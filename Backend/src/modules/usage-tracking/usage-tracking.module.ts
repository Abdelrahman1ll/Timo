import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsageRecord } from './entities/usage-record.entity';
import { Device } from '../devices/entities/device.entity';
import { FamilyMember } from '../families/entities/family-member.entity';
import { ParentalRule } from '../restrictions/entities/parental-rule.entity';
import { NotificationsModule } from '../notifications/notifications.module';
import { UsageTrackingController } from './usage-tracking.controller';
import { UsageTrackingService } from './usage-tracking.service';

@Module({
  imports: [TypeOrmModule.forFeature([UsageRecord, Device, FamilyMember, ParentalRule]), NotificationsModule],
  controllers: [UsageTrackingController],
  providers: [UsageTrackingService],
  exports: [UsageTrackingService],
})
export class UsageTrackingModule {}
