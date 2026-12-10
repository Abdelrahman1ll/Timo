import { Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { Between, DataSource, Repository } from 'typeorm';
import { found } from '../../common/ownership';
import { assertRange } from '../../common/range.dto';
import { dateRange } from '../../common/time';
import { upsertRow } from '../../database/queries';
import { allowanceFor } from '../app-limits/helpers/limit-rules';
import { Device } from '../devices/entities/device.entity';
import { FamilyMember } from '../families/entities/family-member.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { ParentalRule, WHOLE_PHONE } from '../restrictions/entities/parental-rule.entity';
import { SettingsService } from '../settings/settings.service';
import type { UsageBatchDto } from './dto/usage-batch.dto';
import type { UsageQueryDto } from './dto/usage-query.dto';
import { UsageRecord } from './entities/usage-record.entity';
import { limitMessage } from './helpers/limit-message';

@Injectable()
export class UsageTrackingService {
  constructor(
    @InjectRepository(UsageRecord) private readonly records: Repository<UsageRecord>,
    @InjectRepository(Device) private readonly devices: Repository<Device>,
    @InjectRepository(FamilyMember) private readonly memberships: Repository<FamilyMember>,
    @InjectRepository(ParentalRule) private readonly rules: Repository<ParentalRule>,
    @InjectDataSource() private readonly database: DataSource,
    private readonly notifications: NotificationsService,
    private readonly settings: SettingsService,
  ) {}

  /** Records carry the day's running total, so re-uploading replaces instead of adding. */
  async ingest(userId: string, { deviceId, records }: UsageBatchDto) {
    found((await this.devices.existsBy({ id: deviceId, userId })) || null, 'Device');
    let changed = false;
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
        if (
          !existing ||
          existing.appName !== row.appName ||
          existing.durationSec !== row.durationSec ||
          existing.launchCount !== row.launchCount
        ) {
          changed = true;
        }
        await upsertRow(repo, row, ['deviceId', 'appIdentifier', 'localDate']);
      }
    });
    if (changed) {
      const membership = await this.memberships.findOne({ where: { childId: userId }, relations: { family: true } });
      if (membership?.family) await this.notifications.nudge(membership.family.parentId, { type: 'FAMILY' });
    }
    for (const localDate of new Set(records.map((record) => record.localDate))) {
      await this.alertWholePhoneLimit(userId, deviceId, localDate);
    }
    return { accepted: records.length };
  }

  private async alertWholePhoneLimit(userId: string, deviceId: string, localDate: string) {
    const member = await this.memberships.findOne({
      where: { childId: userId, deviceId },
      relations: { family: true, child: true },
    });
    if (!member?.family?.parentId) return;
    const rule = await this.rules.findOneBy({ memberId: member.id, appIdentifier: WHOLE_PHONE });
    if (!rule) return;
    const allowance = rule.blocked ? 0 : allowanceFor(rule, localDate);
    if (allowance === null) return;
    const usage = await this.records.findBy({ userId, deviceId, localDate });
    const usedSec = usage.reduce((total, record) => total + record.durationSec, 0);
    if (usedSec < allowance * 60) return;

    const { language } = await this.settings.get(member.family.parentId);
    await this.notifications.alert(member.family.parentId, {
      type: 'LIMIT_REACHED',
      ...limitMessage(language, member.child!.name),
      data: { type: 'PHONE_LIMIT_REACHED', childId: userId, deviceId, localDate },
      dedupeKey: `phone-limit:${rule.id}:${rule.updatedAt.toISOString()}:${localDate}`,
    });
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
