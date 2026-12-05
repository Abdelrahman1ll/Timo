import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FamiliesModule } from '../families/families.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { UserSettings } from '../settings/entities/user-settings.entity';
import { User } from '../users/entities/user.entity';
import { PairingCode } from './entities/pairing-code.entity';
import { PairingRequest } from './entities/pairing-request.entity';
import { PairingController } from './pairing.controller';
import { PairingService } from './pairing.service';

@Module({
  imports: [TypeOrmModule.forFeature([PairingCode, PairingRequest, User, UserSettings]), FamiliesModule, NotificationsModule],
  controllers: [PairingController],
  providers: [PairingService],
})
export class PairingModule {}
