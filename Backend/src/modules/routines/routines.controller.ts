import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../common/auth';
import { LocalDatePipe } from '../../common/local-date.pipe';
import { DateQueryDto } from '../../common/range.dto';
import { CreateRoutineDto } from './dto/create-routine.dto';
import { RoutineItemDto } from './dto/routine-item.dto';
import { UpdateRoutineDto } from './dto/update-routine.dto';
import { UpdateRoutineItemDto } from './dto/update-routine-item.dto';
import { RoutinesService } from './routines.service';

@ApiTags('routines')
@ApiBearerAuth()
@Controller('routines')
export class RoutinesController {
  constructor(private readonly routines: RoutinesService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() { date }: DateQueryDto) {
    return this.routines.list(user.id, date);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateRoutineDto) {
    return this.routines.create(user, dto);
  }

  @Patch('items/:itemId')
  updateItem(@CurrentUser() user: AuthUser, @Param('itemId', ParseUUIDPipe) id: string, @Body() dto: UpdateRoutineItemDto) {
    return this.routines.updateItem(user, id, dto);
  }

  @Delete('items/:itemId')
  @HttpCode(204)
  removeItem(@CurrentUser() user: AuthUser, @Param('itemId', ParseUUIDPipe) id: string) {
    return this.routines.removeItem(user, id);
  }

  @Put('items/:itemId/completions/:date')
  complete(@CurrentUser() user: AuthUser, @Param('itemId', ParseUUIDPipe) id: string, @Param('date', LocalDatePipe) date: string) {
    return this.routines.setCompleted(user, id, date, true);
  }

  @Delete('items/:itemId/completions/:date')
  uncomplete(@CurrentUser() user: AuthUser, @Param('itemId', ParseUUIDPipe) id: string, @Param('date', LocalDatePipe) date: string) {
    return this.routines.setCompleted(user, id, date, false);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateRoutineDto) {
    return this.routines.update(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.routines.remove(user, id);
  }

  @Post(':id/items')
  addItem(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: RoutineItemDto) {
    return this.routines.addItem(user, id, dto);
  }
}
