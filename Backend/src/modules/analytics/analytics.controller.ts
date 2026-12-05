import { Controller, Get, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../common/auth';
import { DateQueryDto, RangeQueryDto } from '../../common/range.dto';
import { AnalyticsService } from './analytics.service';

@ApiTags('analytics')
@ApiBearerAuth()
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get('dashboard')
  dashboard(@CurrentUser() user: AuthUser, @Query() { date }: DateQueryDto) {
    return this.analytics.dashboard(user.id, date);
  }

  @Get('report')
  report(@CurrentUser() user: AuthUser, @Query() { from, to }: RangeQueryDto) {
    return this.analytics.report(user.id, from, to);
  }
}
