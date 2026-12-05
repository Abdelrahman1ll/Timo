import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../common/auth';
import { AcknowledgeDto } from './dto/acknowledge.dto';
import { SnapshotQueryDto } from './dto/snapshot-query.dto';
import { SyncService } from './sync.service';

@ApiTags('sync')
@ApiBearerAuth()
@Controller('sync')
export class SyncController {
  constructor(private readonly sync: SyncService) {}

  @Get('snapshot')
  snapshot(@CurrentUser() user: AuthUser, @Query() { since }: SnapshotQueryDto) {
    return this.sync.snapshot(user.id, since);
  }

  @Post('ack')
  @HttpCode(200)
  acknowledge(@CurrentUser() user: AuthUser, @Body() { deviceId, version }: AcknowledgeDto) {
    return this.sync.acknowledge(user.id, deviceId, version);
  }
}
