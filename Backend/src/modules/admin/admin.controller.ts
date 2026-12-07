import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Role, Roles, type AuthUser } from '../../common/auth';
import { MessageUserDto } from './dto/message-user.dto';
import { AdminService } from './admin.service';

@ApiTags('admin')
@ApiBearerAuth()
@Roles(Role.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('overview')
  overview(@Query('q') q?: string) {
    return this.admin.overview(q);
  }

  @Get('users/:id')
  userDetail(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.userDetail(id);
  }

  @Post('users/:id/impersonate')
  impersonate(@Param('id', ParseUUIDPipe) id: string) {
    return this.admin.impersonate(id);
  }

  @Post('users/:id/message')
  message(@Param('id', ParseUUIDPipe) id: string, @Body() dto: MessageUserDto) {
    return this.admin.messageUser(id, dto);
  }

  @Delete('users/:id')
  @HttpCode(204)
  removeUser(@CurrentUser() current: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.admin.removeUser(current.id, id);
  }

  @Delete('users/:id/devices/:deviceId')
  removeDevice(@Param('id', ParseUUIDPipe) id: string, @Param('deviceId', ParseUUIDPipe) deviceId: string) {
    return this.admin.removeDevice(id, deviceId);
  }
}
