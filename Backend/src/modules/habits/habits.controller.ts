import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../common/auth';
import { LocalDatePipe } from '../../common/local-date.pipe';
import { DateQueryDto } from '../../common/range.dto';
import { CreateHabitDto } from './dto/create-habit.dto';
import { RecordDto } from './dto/record.dto';
import { UpdateHabitDto } from './dto/update-habit.dto';
import { HabitsService } from './habits.service';

@ApiTags('habits')
@ApiBearerAuth()
@Controller('habits')
export class HabitsController {
  constructor(private readonly habits: HabitsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() { date }: DateQueryDto) {
    return this.habits.list(user.id, date);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateHabitDto) {
    return this.habits.create(user, dto);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateHabitDto) {
    return this.habits.update(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.habits.remove(user, id);
  }

  @Put(':id/records/:date')
  record(
    @CurrentUser() user: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('date', LocalDatePipe) date: string,
    @Body() { count }: RecordDto,
  ) {
    return this.habits.record(user, id, date, count);
  }

  @Get(':id/stats')
  stats(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Query() { date }: DateQueryDto) {
    return this.habits.stats(user.id, id, date);
  }
}
