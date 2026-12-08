import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Role, Roles, type AuthUser } from '../../common/auth';
import { ReportAppsDto } from './dto/report-apps.dto';
import { SetRuleDto } from './dto/set-rule.dto';
import { RestrictionsService } from './restrictions.service';

@ApiTags('restrictions')
@ApiBearerAuth()
@Controller('restrictions')
export class RestrictionsController {
  constructor(private readonly restrictions: RestrictionsService) {}

  @Roles(Role.CHILD)
  @Post('device')
  @HttpCode(200)
  reconnectDevice(@CurrentUser() user: AuthUser) {
    return this.restrictions.reconnectDevice(user);
  }

  @Roles(Role.CHILD)
  @Put('apps')
  reportApps(@CurrentUser() user: AuthUser, @Body() dto: ReportAppsDto) {
    return this.restrictions.reportApps(user, dto);
  }

  @Roles(Role.PARENT)
  @Get('children/:childId')
  overview(@CurrentUser() user: AuthUser, @Param('childId', ParseUUIDPipe) childId: string) {
    return this.restrictions.overview(user.id, childId);
  }

  @Roles(Role.PARENT)
  @Put('children/:childId/rules')
  setRule(@CurrentUser() user: AuthUser, @Param('childId', ParseUUIDPipe) childId: string, @Body() dto: SetRuleDto) {
    return this.restrictions.setRule(user.id, childId, dto);
  }

  @Roles(Role.PARENT)
  @Delete('children/:childId/rules/:ruleId')
  @HttpCode(204)
  removeRule(
    @CurrentUser() user: AuthUser,
    @Param('childId', ParseUUIDPipe) childId: string,
    @Param('ruleId', ParseUUIDPipe) ruleId: string,
  ) {
    return this.restrictions.removeRule(user.id, childId, ruleId);
  }
}
