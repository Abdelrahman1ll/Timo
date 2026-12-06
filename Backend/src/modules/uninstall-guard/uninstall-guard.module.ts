import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FamilyMember } from '../families/entities/family-member.entity';
import { Family } from '../families/entities/family.entity';
import { User } from '../users/entities/user.entity';
import { UninstallGuardController } from './uninstall-guard.controller';
import { UninstallGuardService } from './uninstall-guard.service';

@Module({
  imports: [TypeOrmModule.forFeature([FamilyMember, Family, User])],
  controllers: [UninstallGuardController],
  providers: [UninstallGuardService],
})
export class UninstallGuardModule {}
