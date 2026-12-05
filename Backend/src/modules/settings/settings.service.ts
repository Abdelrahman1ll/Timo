import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { insertIfMissing, upsertRow } from '../../database/queries';
import type { UpdateSettingsDto } from './dto/update-settings.dto';
import { UserSettings } from './entities/user-settings.entity';

/** Settings are also read by every module that needs the user's timezone or goals. */
@Injectable()
export class SettingsService {
  constructor(@InjectRepository(UserSettings) private readonly settings: Repository<UserSettings>) {}

  async get(userId: string) {
    const existing = await this.settings.findOneBy({ userId });
    if (existing) return existing;
    await insertIfMissing(this.settings, { userId });
    return this.settings.findOneByOrFail({ userId });
  }

  async update(userId: string, dto: UpdateSettingsDto) {
    await upsertRow(this.settings, { ...dto, userId }, ['userId']);
    return this.settings.findOneByOrFail({ userId });
  }
}
