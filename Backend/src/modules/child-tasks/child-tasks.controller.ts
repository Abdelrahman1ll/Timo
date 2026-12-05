import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Role, Roles, type AuthUser } from '../../common/auth';
import { ChildTasksService } from './child-tasks.service';
import { CreateChildTaskDto, UpdateChildTaskDto } from './dto/child-task.dto';

@ApiTags('child-tasks')
@ApiBearerAuth()
@Roles(Role.PARENT)
@Controller('child-tasks/:childId')
export class ChildTasksController {
  constructor(private readonly childTasks: ChildTasksService) {}

  @Get()
  overview(@CurrentUser() user: AuthUser, @Param('childId', ParseUUIDPipe) childId: string) {
    return this.childTasks.overview(user.id, childId);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Param('childId', ParseUUIDPipe) childId: string, @Body() dto: CreateChildTaskDto) {
    return this.childTasks.create(user, childId, dto);
  }

  @Patch(':taskId')
  update(
    @CurrentUser() user: AuthUser,
    @Param('childId', ParseUUIDPipe) childId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
    @Body() dto: UpdateChildTaskDto,
  ) {
    return this.childTasks.update(user, childId, taskId, dto);
  }

  @Delete(':taskId')
  @HttpCode(204)
  remove(
    @CurrentUser() user: AuthUser,
    @Param('childId', ParseUUIDPipe) childId: string,
    @Param('taskId', ParseUUIDPipe) taskId: string,
  ) {
    return this.childTasks.remove(user, childId, taskId);
  }
}
