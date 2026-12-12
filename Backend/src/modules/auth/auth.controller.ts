import { Body, Controller, Delete, Get, Headers, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, Public, type AuthUser } from '../../common/auth';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { LoginDto } from './dto/login.dto';
import { LogoutDto } from './dto/logout.dto';
import { ParentApprovalDto } from '../devices/dto/parent-approval.dto';
import { RefreshDto } from './dto/refresh.dto';
import { RegisterDto } from './dto/register.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { AuthService } from './auth.service';

const STRICT = { default: { limit: 10, ttl: 60_000 } };

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Throttle(STRICT)
  @Post('register')
  register(@Body() dto: RegisterDto, @Headers('user-agent') userAgent?: string) {
    return this.auth.register(dto, userAgent);
  }

  @Public()
  @Throttle(STRICT)
  @HttpCode(200)
  @Post('login')
  login(@Body() dto: LoginDto, @Headers('user-agent') userAgent?: string) {
    return this.auth.login(dto, userAgent);
  }

  /** Always answers 204, so it does not reveal which emails have an account. */
  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(204)
  @Post('forgot-password')
  forgotPassword(@Body() { email }: ForgotPasswordDto) {
    return this.auth.forgotPassword(email);
  }

  @Public()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(204)
  @Post('reset-password')
  resetPassword(@Body() { email, code, password }: ResetPasswordDto) {
    return this.auth.resetPassword(email, code, password);
  }

  @Public()
  @HttpCode(200)
  @Post('refresh')
  refresh(@Body() { refreshToken }: RefreshDto, @Headers('user-agent') userAgent?: string) {
    return this.auth.refresh(refreshToken, userAgent);
  }

  @Public()
  @HttpCode(204)
  @Post('logout')
  logout(@Body() { refreshToken, parentPassword }: LogoutDto) {
    return this.auth.logout(refreshToken, parentPassword);
  }

  @ApiBearerAuth()
  @HttpCode(204)
  @Post('logout-all')
  logoutAll(@CurrentUser() user: AuthUser, @Body() { parentPassword }: ParentApprovalDto) {
    return this.auth.endAllSessions(user.id, parentPassword);
  }

  @ApiBearerAuth()
  @Get('sessions')
  sessions(@CurrentUser() user: AuthUser) {
    return this.auth.sessions(user.id, user.sessionId);
  }

  @ApiBearerAuth()
  @HttpCode(204)
  @Delete('sessions/:id')
  revoke(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() { parentPassword }: ParentApprovalDto) {
    return this.auth.revokeSession(user.id, id, parentPassword);
  }
}
