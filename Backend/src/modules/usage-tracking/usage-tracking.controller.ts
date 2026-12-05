import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../common/auth';
import { UsageBatchDto } from './dto/usage-batch.dto';
import { UsageQueryDto } from './dto/usage-query.dto';
import { UsageTrackingService } from './usage-tracking.service';

@ApiTags('usage')
@ApiBearerAuth()
@Controller('usage')
export class UsageTrackingController {
  constructor(private readonly usage: UsageTrackingService) {}

  @Post('batch')
  @HttpCode(200)
  ingest(@CurrentUser() user: AuthUser, @Body() dto: UsageBatchDto) {
    return this.usage.ingest(user.id, dto);
  }

  @Get('summary')
  summary(@CurrentUser() user: AuthUser, @Query() query: UsageQueryDto) {
    return this.usage.summary(user.id, query);
  }
}
