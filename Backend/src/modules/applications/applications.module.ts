import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Application } from './entities/application.entity';
import { AppGroup } from './entities/app-group.entity';
import { Device } from '../devices/entities/device.entity';
import { AppGroupsController, ApplicationsController } from './applications.controller';
import { ApplicationsService } from './applications.service';

@Module({
  imports: [TypeOrmModule.forFeature([Application, AppGroup, Device])],
  controllers: [ApplicationsController, AppGroupsController],
  providers: [ApplicationsService],
  exports: [ApplicationsService],
})
export class ApplicationsModule {}
