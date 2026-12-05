import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Role, Roles, type AuthUser } from '../../common/auth';
import { AlarmsService } from './alarms.service';
import { CreateAlarmDto } from './dto/create-alarm.dto';
import { ReceivedDto } from './dto/received.dto';

@ApiTags('alarms')
@ApiBearerAuth()
@Controller('alarms')
export class AlarmsController {
  constructor(private readonly alarms: AlarmsService) {}

  @Roles(Role.PARENT)
  @Get('children/:childId')
  list(@CurrentUser() user: AuthUser, @Param('childId', ParseUUIDPipe) childId: string) {
    return this.alarms.list(user.id, childId);
  }

  @Roles(Role.PARENT)
  @Post('children/:childId')
  create(@CurrentUser() user: AuthUser, @Param('childId', ParseUUIDPipe) childId: string, @Body() dto: CreateAlarmDto) {
    return this.alarms.create(user.id, childId, dto);
  }

  @Roles(Role.PARENT)
  @Post('children/:childId/:alarmId/resend')
  @HttpCode(200)
  resend(
    @CurrentUser() user: AuthUser,
    @Param('childId', ParseUUIDPipe) childId: string,
    @Param('alarmId', ParseUUIDPipe) alarmId: string,
  ) {
    return this.alarms.resend(user.id, childId, alarmId);
  }

  @Roles(Role.PARENT)
  @Delete('children/:childId/:alarmId')
  @HttpCode(204)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('childId', ParseUUIDPipe) childId: string,
    @Param('alarmId', ParseUUIDPipe) alarmId: string,
  ) {
    return this.alarms.remove(user.id, childId, alarmId);
  }

  @Roles(Role.CHILD)
  @Post(':alarmId/received')
  @HttpCode(204)
  received(@CurrentUser() user: AuthUser, @Param('alarmId', ParseUUIDPipe) alarmId: string, @Body() { send }: ReceivedDto) {
    return this.alarms.received(user, alarmId, send);
  }
}
