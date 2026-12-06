import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppLimit } from './entities/app-limit.entity';
import { LimitException } from './entities/limit-exception.entity';
import { Application } from '../applications/entities/application.entity';
import { AppGroup } from '../applications/entities/app-group.entity';
import { AppLimitsController } from './app-limits.controller';
import { AppLimitsService } from './app-limits.service';

@Module({
  imports: [TypeOrmModule.forFeature([AppLimit, LimitException, Application, AppGroup])],
  controllers: [AppLimitsController],
  providers: [AppLimitsService],
  exports: [AppLimitsService],
})
export class AppLimitsModule {}
