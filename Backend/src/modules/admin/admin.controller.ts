import { Controller, Delete, Get, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Role, Roles } from '../../common/auth';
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

  @Delete('users/:id/devices/:deviceId')
  removeDevice(@Param('id', ParseUUIDPipe) id: string, @Param('deviceId', ParseUUIDPipe) deviceId: string) {
    return this.admin.removeDevice(id, deviceId);
  }
}
