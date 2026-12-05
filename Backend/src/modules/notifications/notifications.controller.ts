import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiSecurity, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Public, type AuthUser } from '../../common/auth';
import { AdminKeyGuard } from './helpers/admin-key.guard';
import { AnnouncementDto } from './dto/announcement.dto';
import { ListNotificationsDto } from './dto/list-notifications.dto';
import { ReportDeliveriesDto } from './dto/report-deliveries.dto';
import { NotificationsService } from './notifications.service';

@ApiTags('notifications')
@ApiBearerAuth()
@Controller('notifications')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: ListNotificationsDto) {
    return this.notifications.list(user.id, query);
  }

  @Post('read-all')
  @HttpCode(204)
  readAll(@CurrentUser() user: AuthUser) {
    return this.notifications.markAllRead(user.id);
  }

  @Post('deliveries')
  deliveries(@CurrentUser() user: AuthUser, @Body() dto: ReportDeliveriesDto) {
    return this.notifications.reportDeliveries(user.id, dto);
  }

  @Public()
  @UseGuards(AdminKeyGuard)
  @ApiSecurity('admin-key')
  @Post('announcements')
  announce(@Body() dto: AnnouncementDto) {
    return this.notifications.announce(dto);
  }

  @Post(':id/read')
  @HttpCode(204)
  read(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.notifications.markRead(user.id, id);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.notifications.remove(user.id, id);
  }
}
