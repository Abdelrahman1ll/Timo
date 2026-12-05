import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../common/auth';
import { BulkApplicationsDto } from './dto/bulk-applications.dto';
import { CreateGroupDto } from './dto/create-group.dto';
import { UpdateApplicationDto } from './dto/update-application.dto';
import { UpdateGroupDto } from './dto/update-group.dto';
import { UpsertApplicationDto } from './dto/upsert-application.dto';
import { ApplicationsService } from './applications.service';

@ApiTags('applications')
@ApiBearerAuth()
@Controller('applications')
export class ApplicationsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.applications.list(user.id);
  }

  @Put()
  async upsert(@CurrentUser() user: AuthUser, @Body() dto: UpsertApplicationDto) {
    const [saved] = await this.applications.upsert(user, [dto]);
    return saved;
  }

  @Put('bulk')
  bulk(@CurrentUser() user: AuthUser, @Body() { items }: BulkApplicationsDto) {
    return this.applications.upsert(user, items);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateApplicationDto) {
    return this.applications.update(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.applications.remove(user, id);
  }
}

@ApiTags('applications')
@ApiBearerAuth()
@Controller('app-groups')
export class AppGroupsController {
  constructor(private readonly applications: ApplicationsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.applications.groups(user.id);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateGroupDto) {
    return this.applications.createGroup(user, dto);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateGroupDto) {
    return this.applications.updateGroup(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.applications.removeGroup(user, id);
  }
}
