import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Role, Roles, type AuthUser } from '../../common/auth';
import { RangeQueryDto } from '../../common/range.dto';
import { ChildReportsService } from './child-reports.service';

@ApiTags('child-reports')
@ApiBearerAuth()
@Roles(Role.PARENT)
@Controller('child-reports')
export class ChildReportsController {
  constructor(private readonly reports: ChildReportsService) {}

  @Get('dashboard')
  dashboard(@CurrentUser() user: AuthUser) {
    return this.reports.dashboard(user.id);
  }

  @Get(':childId')
  report(@CurrentUser() user: AuthUser, @Param('childId', ParseUUIDPipe) childId: string, @Query() range: RangeQueryDto) {
    return this.reports.report(user.id, childId, range);
  }
}
