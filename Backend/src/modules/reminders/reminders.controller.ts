import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../common/auth';
import { RangeQueryDto } from '../../common/range.dto';
import { SnoozeDto } from './dto/snooze.dto';
import { RemindersService } from './reminders.service';

@ApiTags('reminders')
@ApiBearerAuth()
@Controller('reminders')
export class RemindersController {
  constructor(private readonly reminders: RemindersService) {}

  @Get('upcoming')
  upcoming(@CurrentUser() user: AuthUser, @Query() { from, to }: RangeQueryDto) {
    return this.reminders.upcoming(user.id, from, to);
  }

  @Post(':id/snooze')
  @HttpCode(200)
  snooze(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() { minutes }: SnoozeDto) {
    return this.reminders.snooze(user, id, minutes);
  }

  @Delete(':id/snooze')
  clear(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.reminders.setSnooze(user, id, null);
  }
}
