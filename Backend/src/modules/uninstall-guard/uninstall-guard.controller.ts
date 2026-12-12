import { Body, Controller, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, Role, Roles, type AuthUser } from '../../common/auth';
import { VerifyPasswordDto } from './dto/verify-password.dto';
import { VerifyChildPasswordDto } from './dto/verify-child-password.dto';
import { ConsumeRemovalAuthorizationDto } from './dto/consume-removal-authorization.dto';
import { UninstallGuardService } from './uninstall-guard.service';

@ApiTags('uninstall-guard')
@ApiBearerAuth()
@Roles(Role.CHILD)
@Controller('uninstall-guard')
export class UninstallGuardController {
  constructor(private readonly guard: UninstallGuardService) {}

  @Roles(Role.PARENT)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(204)
  @Post('parent/verify')
  verifyParent(@CurrentUser() user: AuthUser, @Body() { password }: VerifyPasswordDto) {
    return this.guard.verifyParent(user.id, password);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @HttpCode(204)
  @Post('verify')
  verify(@CurrentUser() user: AuthUser, @Body() { password, action }: VerifyChildPasswordDto) {
    return this.guard.verifyForChild(user.id, password, action);
  }

  @Roles(Role.PARENT)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Post('children/:childId/authorize-removal')
  authorizeRemoval(
    @CurrentUser() user: AuthUser,
    @Param('childId', ParseUUIDPipe) childId: string,
    @Body() { password }: VerifyPasswordDto,
  ) {
    return this.guard.authorizeRemoval(user.id, childId, password);
  }

  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(200)
  @Post('authorization/consume')
  consume(@CurrentUser() user: AuthUser, @Body() { token }: ConsumeRemovalAuthorizationDto) {
    return this.guard.consumeRemovalAuthorization(user, token);
  }
}
