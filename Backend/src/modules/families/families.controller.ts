import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, Role, Roles, type AuthUser } from '../../common/auth';
import { RenameFamilyDto } from './dto/rename-family.dto';
import { FamiliesService } from './families.service';

@ApiTags('families')
@ApiBearerAuth()
@Roles(Role.PARENT)
@Controller('families')
export class FamiliesController {
  constructor(private readonly families: FamiliesService) {}

  @Get('me')
  overview(@CurrentUser() user: AuthUser) {
    return this.families.overview(user.id);
  }

  @Patch('me')
  rename(@CurrentUser() user: AuthUser, @Body() { name }: RenameFamilyDto) {
    return this.families.rename(user.id, name);
  }

  @Delete('me/children/:childId')
  @HttpCode(204)
  removeChild(@CurrentUser() user: AuthUser, @Param('childId', ParseUUIDPipe) childId: string) {
    return this.families.removeChild(user.id, childId);
  }
}
