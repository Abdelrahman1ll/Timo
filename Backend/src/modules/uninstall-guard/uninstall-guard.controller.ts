import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, Role, Roles, type AuthUser } from '../../common/auth';
import { VerifyPasswordDto } from './dto/verify-password.dto';
import { UninstallGuardService } from './uninstall-guard.service';

@ApiTags('uninstall-guard')
@ApiBearerAuth()
@Roles(Role.CHILD)
@Controller('uninstall-guard')
export class UninstallGuardController {
  constructor(private readonly guard: UninstallGuardService) {}

  /** Strictly limited, so the parent's password cannot be guessed from the child's phone. */
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(204)
  @Post('verify')
  verify(@CurrentUser() user: AuthUser, @Body() { password }: VerifyPasswordDto) {
    return this.guard.verify(user.id, password);
  }
}
