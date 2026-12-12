import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../common/auth';
import { ChangePasswordDto } from './dto/change-password.dto';
import { DeleteAccountDto } from './dto/delete-account.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UsersService } from './users.service';

@ApiTags('users')
@ApiBearerAuth()
@Controller('users/me')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  me(@CurrentUser() user: AuthUser) {
    return this.users.get(user.id);
  }

  @Patch()
  update(@CurrentUser() user: AuthUser, @Body() { name }: UpdateProfileDto) {
    return this.users.rename(user.id, name);
  }

  @Post('password')
  @HttpCode(204)
  password(@CurrentUser() user: AuthUser, @Body() dto: ChangePasswordDto) {
    if (dto.currentPassword === dto.newPassword) throw new BadRequestException('Choose a different password');
    return this.users.changePassword(user, dto.currentPassword, dto.newPassword);
  }

  @Delete()
  @HttpCode(204)
  remove(@CurrentUser() user: AuthUser, @Body() { password, parentPassword }: DeleteAccountDto) {
    return this.users.delete(user.id, password, parentPassword);
  }
}
