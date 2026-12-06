import { Global, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { Env } from '../../config/env';
import { Device } from '../devices/entities/device.entity';
import { DevicesModule } from '../devices/devices.module';
import { User } from '../users/entities/user.entity';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PasswordReset } from './entities/password-reset.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { AuthGuard } from './helpers/auth.guard';
import { MailerService } from './helpers/mailer.service';
import { RolesGuard } from './helpers/roles.guard';
import { SessionVerifier } from './helpers/session-verifier.service';

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([RefreshToken, PasswordReset, User, Device]),
    DevicesModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        secret: config.get('JWT_ACCESS_SECRET', { infer: true }),
        signOptions: { algorithm: 'HS256' },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    MailerService,
    SessionVerifier,
    // In this order: roles are checked once the caller is known.
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
  exports: [AuthService, SessionVerifier],
})
export class AuthModule {}
