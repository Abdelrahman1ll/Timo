import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../common/auth';
import { DateQueryDto, RangeQueryDto } from '../../common/range.dto';
import { SaveSessionDto } from './dto/save-session.dto';
import { FocusService } from './focus.service';

@ApiTags('focus')
@ApiBearerAuth()
@Controller('focus')
export class FocusController {
  constructor(private readonly focus: FocusService) {}

  @Get('sessions')
  list(@CurrentUser() user: AuthUser, @Query() { from, to }: RangeQueryDto) {
    return this.focus.list(user.id, from, to);
  }

  @Get('stats')
  stats(@CurrentUser() user: AuthUser, @Query() { date }: DateQueryDto) {
    return this.focus.stats(user.id, date);
  }

  @Put('sessions/:clientId')
  save(@CurrentUser() user: AuthUser, @Param('clientId', ParseUUIDPipe) clientId: string, @Body() dto: SaveSessionDto) {
    return this.focus.save(user, clientId, dto);
  }

  @Delete('sessions/:clientId')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('clientId', ParseUUIDPipe) clientId: string) {
    return this.focus.remove(user.id, clientId);
  }
}
