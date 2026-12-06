import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { Between, DataSource, Repository } from 'typeorm';
import { found } from '../../common/ownership';
import { assertRange } from '../../common/range.dto';
import { dateRange } from '../../common/time';
import { upsertRow } from '../../database/queries';
import { Device } from '../devices/entities/device.entity';
import type { UsageBatchDto } from './dto/usage-batch.dto';
import type { UsageQueryDto } from './dto/usage-query.dto';
import { UsageRecord } from './entities/usage-record.entity';

@Injectable()
export class UsageTrackingService {
  constructor(
    @InjectRepository(UsageRecord) private readonly records: Repository<UsageRecord>,
    @InjectRepository(Device) private readonly devices: Repository<Device>,
    @InjectDataSource() private readonly database: DataSource,
  ) {}

  /** Records carry the day's running total, so re-uploading replaces instead of adding. */
  async ingest(userId: string, { deviceId, records }: UsageBatchDto) {
    found((await this.devices.existsBy({ id: deviceId, userId })) || null, 'Device');
    await this.database.transaction(async (manager) => {
      const repo = manager.getRepository(UsageRecord);
      for (const { appIdentifier, localDate, appName, durationSec, launchCount } of records) {
        const existing = await repo.findOneBy({ deviceId, appIdentifier, localDate });
        const row = {
          userId,
          deviceId,
          appIdentifier,
          localDate,
          appName,
          durationSec: Math.max(existing?.durationSec ?? 0, durationSec),
          launchCount: Math.max(existing?.launchCount ?? 0, launchCount ?? 0),
        };
        await upsertRow(repo, row, ['deviceId', 'appIdentifier', 'localDate']);
      }
    });
    return { accepted: records.length };
  }

  async summary(userId: string, query: UsageQueryDto) {
    assertRange(query);
    const { from, to, deviceId } = query;
    const records = await this.records.findBy({ userId, localDate: Between(from, to), ...(deviceId ? { deviceId } : {}) });
    const byDay = new Map(dateRange(from, to).map((date) => [date, 0]));
    const byApp = new Map<string, { appIdentifier: string; appName: string; durationSec: number; launchCount: number }>();
    for (const record of records) {
      byDay.set(record.localDate, (byDay.get(record.localDate) ?? 0) + record.durationSec);
      const app = byApp.get(record.appIdentifier) ?? {
        appIdentifier: record.appIdentifier,
        appName: record.appName,
        durationSec: 0,
        launchCount: 0,
      };
      app.durationSec += record.durationSec;
      app.launchCount += record.launchCount;
      byApp.set(record.appIdentifier, app);
    }
    return {
      totalSec: records.reduce((sum, r) => sum + r.durationSec, 0),
      days: [...byDay].map(([date, durationSec]) => ({ date, durationSec })),
      apps: [...byApp.values()].sort((a, b) => b.durationSec - a.durationSec),
    };
  }
}
