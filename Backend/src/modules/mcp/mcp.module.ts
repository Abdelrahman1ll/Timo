import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import type { Env } from '../../config/env';
import { AppLimitsModule } from '../app-limits/app-limits.module';
import { AppLimit } from '../app-limits/entities/app-limit.entity';
import { ApplicationsModule } from '../applications/applications.module';
import { Application } from '../applications/entities/application.entity';
import { TasksModule } from '../tasks/tasks.module';
import { UsageTrackingModule } from '../usage-tracking/usage-tracking.module';
import { User } from '../users/entities/user.entity';
import { McpAction } from './entities/mcp-action.entity';
import { McpConnection } from './entities/mcp-connection.entity';
import { AppTools } from './helpers/app-tools';
import { McpController, McpDiscoveryController } from './mcp.controller';
import { McpService } from './mcp.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Application, AppLimit, User, McpAction, McpConnection]),
    TasksModule,
    ApplicationsModule,
    AppLimitsModule,
    UsageTrackingModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        secret: config.get('JWT_ACCESS_SECRET', { infer: true }),
        signOptions: { algorithm: 'HS256' },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
  ],
  controllers: [McpController, McpDiscoveryController],
  providers: [McpService, AppTools],
})
export class McpModule {}
