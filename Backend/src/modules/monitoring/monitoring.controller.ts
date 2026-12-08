import { Body, Controller, DefaultValuePipe, Get, HttpCode, Param, ParseIntPipe, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Role, Roles, type AuthUser } from '../../common/auth';
import { CameraDto } from './dto/camera.dto';
import { DiagnosticsDto } from './dto/diagnostics.dto';
import { SignalDto } from './dto/signal.dto';
import { StartSessionDto } from './dto/start-session.dto';
import { MonitoringService } from './monitoring.service';

@ApiTags('monitoring')
@ApiBearerAuth()
@Controller('monitoring')
export class MonitoringController {
  constructor(private readonly monitoring: MonitoringService) {}

  @Roles(Role.PARENT)
  @Post('children/:childId')
  start(@CurrentUser() user: AuthUser, @Param('childId', ParseUUIDPipe) childId: string, @Body() dto: StartSessionDto) {
    return this.monitoring.start(user, childId, dto);
  }

  @Roles(Role.CHILD)
  @Get('pending')
  pending(@CurrentUser() user: AuthUser) {
    return this.monitoring.pending(user);
  }

  @Roles(Role.CHILD)
  @Post('sessions/:id/accept')
  @HttpCode(200)
  accept(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.monitoring.accept(user, id);
  }

  @Roles(Role.CHILD)
  @Post('sessions/:id/decline')
  @HttpCode(204)
  decline(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.monitoring.decline(user, id);
  }

  @Roles(Role.PARENT)
  @Post('sessions/:id/camera')
  @HttpCode(200)
  camera(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() { facing }: CameraDto) {
    return this.monitoring.camera(user, id, facing);
  }

  @Get('sessions/:id')
  read(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Query('after', new DefaultValuePipe(0), ParseIntPipe) after: number,
  ) {
    return this.monitoring.read(user, id, after);
  }

  @Post('sessions/:id/signals')
  @HttpCode(204)
  signal(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: SignalDto) {
    return this.monitoring.signal(user, id, dto);
  }

  @Post('sessions/:id/diagnostics')
  @HttpCode(204)
  diagnostics(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: DiagnosticsDto) {
    return this.monitoring.diagnostics(user, id, dto);
  }

  @Post('sessions/:id/end')
  @HttpCode(204)
  end(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.monitoring.end(user, id);
  }
}
