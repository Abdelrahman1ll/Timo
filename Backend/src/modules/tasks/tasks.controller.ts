import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../common/auth';
import { DateQueryDto, RangeQueryDto } from '../../common/range.dto';
import { CategoryDto } from './dto/category.dto';
import { CreateTaskDto } from './dto/create-task.dto';
import { ListTasksDto } from './dto/list-tasks.dto';
import { OccurrenceDto } from './dto/occurrence.dto';
import { PostponeDto } from './dto/postpone.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { UpdateTaskDto } from './dto/update-task.dto';
import { BulkDeleteTasksDto } from './dto/bulk-delete.dto';
import { TasksService } from './tasks.service';

@ApiTags('tasks')
@ApiBearerAuth()
@Controller('tasks')
export class TasksController {
  constructor(private readonly tasks: TasksService) {}

  @Get()
  list(@CurrentUser() user: AuthUser, @Query() query: ListTasksDto) {
    return this.tasks.list(user.id, query);
  }

  @Get('agenda')
  agenda(@CurrentUser() user: AuthUser, @Query() { date }: DateQueryDto) {
    return this.tasks.agenda(user.id, date);
  }

  @Get('calendar')
  calendar(@CurrentUser() user: AuthUser, @Query() { from, to }: RangeQueryDto) {
    return this.tasks.calendar(user.id, from, to);
  }

  @Get(':id')
  get(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.tasks.get(user.id, id);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateTaskDto) {
    return this.tasks.create(user, dto);
  }

  @Delete('bulk')
  @HttpCode(204)
  bulkRemove(@CurrentUser() user: AuthUser, @Body() dto: BulkDeleteTasksDto) {
    return this.tasks.removeMany(user, dto.ids);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateTaskDto) {
    return this.tasks.update(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.tasks.remove(user, id);
  }

  @Post(':id/complete')
  @HttpCode(200)
  complete(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() { date }: OccurrenceDto) {
    return this.tasks.setCompleted(user, id, true, date);
  }

  @Post(':id/reopen')
  @HttpCode(200)
  reopen(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() { date }: OccurrenceDto) {
    return this.tasks.setCompleted(user, id, false, date);
  }

  @Post(':id/postpone')
  @HttpCode(200)
  postpone(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: PostponeDto) {
    return this.tasks.postpone(user, id, dto);
  }
}

@ApiTags('tasks')
@ApiBearerAuth()
@Controller('task-categories')
export class TaskCategoriesController {
  constructor(private readonly tasks: TasksService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.tasks.categories(user.id);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CategoryDto) {
    return this.tasks.createCategory(user, dto);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateCategoryDto) {
    return this.tasks.updateCategory(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.tasks.removeCategory(user, id);
  }
}
