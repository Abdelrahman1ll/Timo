import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../common/auth';
import { CreateExceptionDto } from './dto/create-exception.dto';
import { CreateLimitDto } from './dto/create-limit.dto';
import { UpdateLimitDto } from './dto/update-limit.dto';
import { AppLimitsService } from './app-limits.service';

@ApiTags('limits')
@ApiBearerAuth()
@Controller('limits')
export class AppLimitsController {
  constructor(private readonly limits: AppLimitsService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.limits.list(user.id);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateLimitDto) {
    return this.limits.create(user, dto);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateLimitDto) {
    return this.limits.update(user, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.limits.remove(user, id);
  }

  @Post(':id/exceptions')
  exception(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: CreateExceptionDto) {
    return this.limits.grantException(user, id, dto);
  }
}
