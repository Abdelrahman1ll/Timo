import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser, Role, Roles, type AuthUser } from '../../common/auth';
import { RequestPairingDto } from './dto/request-pairing.dto';
import { PairingService } from './pairing.service';

@ApiTags('pairing')
@ApiBearerAuth()
@Controller('pairing')
export class PairingController {
  constructor(private readonly pairing: PairingService) {}

  @Roles(Role.PARENT)
  @Post('codes')
  createCode(@CurrentUser() user: AuthUser) {
    return this.pairing.createCode(user.id);
  }

  @Roles(Role.PARENT)
  @Get('requests')
  pending(@CurrentUser() user: AuthUser) {
    return this.pairing.pending(user.id);
  }

  @Roles(Role.PARENT)
  @HttpCode(200)
  @Post('requests/:id/approve')
  approve(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.pairing.approve(user.id, id);
  }

  @Roles(Role.PARENT)
  @HttpCode(204)
  @Post('requests/:id/reject')
  reject(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.pairing.reject(user.id, id);
  }

  /** Strictly limited, so codes cannot be guessed. */
  @Roles(Role.CHILD)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('requests')
  request(@CurrentUser() user: AuthUser, @Body() { code }: RequestPairingDto) {
    return this.pairing.request(user, code);
  }

  @Roles(Role.CHILD)
  @Get('status')
  status(@CurrentUser() user: AuthUser) {
    return this.pairing.status(user.id);
  }

  @Roles(Role.CHILD)
  @HttpCode(204)
  @Delete('requests/:id')
  cancel(@CurrentUser() user: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.pairing.cancel(user.id, id);
  }
}
