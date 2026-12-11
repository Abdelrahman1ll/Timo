import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminKeyGuard } from '../notifications/helpers/admin-key.guard';
import { AppUpdate } from './entities/app-update.entity';
import { UpdateDevice } from './entities/update-device.entity';
import { UpdateFile } from './entities/update-file.entity';
import { UpdatesController } from './updates.controller';
import { UpdatesService } from './updates.service';

@Module({
  imports: [TypeOrmModule.forFeature([AppUpdate, UpdateFile, UpdateDevice])],
  controllers: [UpdatesController],
  providers: [UpdatesService, AdminKeyGuard],
})
export class UpdatesModule {}
