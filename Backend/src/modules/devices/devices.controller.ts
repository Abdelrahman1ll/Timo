import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Public, type AuthUser } from '../../common/auth';
import { DeviceInfoDto } from './dto/device-info.dto';
import { HeartbeatDto } from './dto/heartbeat.dto';
import { ParentApprovalDto } from './dto/parent-approval.dto';
import { UpdateDeviceDto } from './dto/update-device.dto';
import { DevicesService } from './devices.service';

@ApiTags('devices')
@ApiBearerAuth()
@Controller('devices')
export class DevicesController {
  constructor(private readonly devices: DevicesService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.devices.list(user.id);
  }

  @Post()
  register(@CurrentUser() user: AuthUser, @Body() dto: DeviceInfoDto) {
    return this.devices.register(user.id, dto);
  }

  /** The phone's background service says it is online. Its own token stands in for a sign-in. */
  @Public()
  @Post('heartbeat')
  @HttpCode(200)
  heartbeat(@Body() dto: HeartbeatDto) {
    return this.devices.heartbeat(dto.deviceId, dto.token, dto.attempt);
  }

  @Post(':id/heartbeat-token')
  heartbeatToken(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.devices.heartbeatToken(user.id, id);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateDeviceDto) {
    return this.devices.update(user.id, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() { parentPassword }: ParentApprovalDto) {
    return this.devices.remove(user.id, id, parentPassword);
  }
}
