import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminKeyGuard } from '../notifications/helpers/admin-key.guard';
import { ApkReleasesController } from './apk-releases.controller';
import { ApkReleasesService } from './apk-releases.service';
import { ApkChunk } from './entities/apk-chunk.entity';
import { ApkDevice } from './entities/apk-device.entity';
import { ApkRelease } from './entities/apk-release.entity';

@Module({
  imports: [TypeOrmModule.forFeature([ApkRelease, ApkChunk, ApkDevice])],
  controllers: [ApkReleasesController],
  providers: [ApkReleasesService, AdminKeyGuard],
})
export class ApkReleasesModule {}
