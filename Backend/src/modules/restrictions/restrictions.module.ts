import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FamiliesModule } from '../families/families.module';
import { SettingsModule } from '../settings/settings.module';
import { UsageRecord } from '../usage-tracking/entities/usage-record.entity';
import { ChildApp } from './entities/child-app.entity';
import { ParentalRule } from './entities/parental-rule.entity';
import { RestrictionsController } from './restrictions.controller';
import { RestrictionsService } from './restrictions.service';

@Module({
  imports: [TypeOrmModule.forFeature([ChildApp, ParentalRule, UsageRecord]), FamiliesModule, SettingsModule],
  controllers: [RestrictionsController],
  providers: [RestrictionsService],
})
export class RestrictionsModule {}
