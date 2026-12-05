import { Body, Controller, Get, Patch } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser, type AuthUser } from '../../common/auth';
import { SyncService } from '../sync/sync.service';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import { SettingsService } from './settings.service';

@ApiTags('settings')
@ApiBearerAuth()
@Controller('settings')
export class SettingsController {
  constructor(
    private readonly settings: SettingsService,
    private readonly sync: SyncService,
  ) {}

  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.settings.get(user.id);
  }

  @Patch()
  async update(@CurrentUser() user: AuthUser, @Body() dto: UpdateSettingsDto) {
    const updated = await this.settings.update(user.id, dto);
    await this.sync.bump(user.id, user.deviceId);
    return updated;
  }
}
