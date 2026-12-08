import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, Not, Repository } from 'typeorm';
import type { AuthUser } from '../../common/auth';
import { found } from '../../common/ownership';
import { todayIn } from '../../common/time';
import { deleteRow, upsertRow } from '../../database/queries';
import { FamiliesService } from '../families/families.service';
import { SettingsService } from '../settings/settings.service';
import { SyncService } from '../sync/sync.service';
import { UsageRecord } from '../usage-tracking/entities/usage-record.entity';
import type { ReportAppsDto } from './dto/report-apps.dto';
import type { SetRuleDto } from './dto/set-rule.dto';
import { ChildApp } from './entities/child-app.entity';
import { ParentalRule, WHOLE_PHONE } from './entities/parental-rule.entity';

@Injectable()
export class RestrictionsService {
  constructor(
    @InjectRepository(ChildApp) private readonly apps: Repository<ChildApp>,
    @InjectRepository(ParentalRule) private readonly rules: Repository<ParentalRule>,
    @InjectRepository(UsageRecord) private readonly usage: Repository<UsageRecord>,
    @InjectDataSource() private readonly database: DataSource,
    private readonly families: FamiliesService,
    private readonly settings: SettingsService,
    private readonly sync: SyncService,
  ) {}

  async reconnectDevice(child: AuthUser) {
    if (!child.deviceId) throw new ForbiddenException('Sign in from a registered device');
    return this.families.reconnectDevice(child.id, child.deviceId);
  }

  /** Replaces the app list. Accepted only from the device the child connected with. */
  async reportApps(child: AuthUser, { apps }: ReportAppsDto) {
    const member = await this.families.memberByChild(child.id);
    if (!member || member.deviceId !== child.deviceId) {
      throw new ForbiddenException('Only the connected device of a child reports its apps');
    }
    const memberId = member.id;
    // One row per app, however often the device lists it.
    const rows = [...new Map(apps.map((app) => [app.appIdentifier, app])).values()].map(
      ({ appIdentifier, displayName, category, isSystem }) => ({ memberId, appIdentifier, displayName, category: category ?? null, isSystem: !!isSystem }),
    );
    await this.database.transaction(async (manager) => {
      const repo = manager.getRepository(ChildApp);
      await repo.delete({ memberId });
      if (rows.length) await repo.insert(rows);
    });
    // A removed application cannot be limited or blocked. Delete its parent
    // rule as soon as the child's connected phone reports the new app list;
    // the next snapshot then removes it from both the parent and child views.
    const identifiers = rows.map((row) => row.appIdentifier);
    const stale = identifiers.length
      ? await this.rules.delete({ memberId, appIdentifier: Not(In([...identifiers, WHOLE_PHONE])) })
      : await this.rules.delete({ memberId, appIdentifier: Not(WHOLE_PHONE) });
    if (stale?.affected) await this.sync.bump(child.id, child.deviceId);
    return { accepted: rows.length };
  }

  /** Everything the parent's control page shows about one child. */
  async overview(parentId: string, childId: string) {
    const member = await this.families.childOf(parentId, childId);
    const { timezone } = await this.settings.get(childId);
    const { device } = member;
    const [apps, rules, records] = await Promise.all([
      this.apps.find({ where: { memberId: member.id }, order: { displayName: 'ASC' } }),
      this.rules.findBy({ memberId: member.id }),
      device ? this.usage.findBy({ userId: childId, deviceId: device.id, localDate: todayIn(timezone) }) : [],
    ]);
    const used = new Map(records.map((record) => [record.appIdentifier, record]));
    const ruleFor = new Map(rules.map((rule) => [rule.appIdentifier, rule]));
    const listed = new Map<string, { appIdentifier: string; displayName: string; category: string | null; isSystem: boolean }>(
      apps.map((app) => [app.appIdentifier, app]),
    );
    const capabilities = device?.capabilities ?? null;
    return {
      childName: member.child!.name,
      /** False when the phone cannot enforce rules right now, as far as it last reported. */
      protectionActive: !!(capabilities?.usageAccess && capabilities.overlay && capabilities.monitoring),
      platform: device?.platform ?? null,
      lastSyncAt: device?.lastSyncAt ?? null,
      totalSec: records.reduce((sum, record) => sum + record.durationSec, 0),
      phoneRule: ruleFor.get(WHOLE_PHONE) ?? null,
      apps: [...listed.values()]
        .map(({ appIdentifier, displayName, category, isSystem }) => ({
          appIdentifier,
          displayName,
          category,
          isSystem,
          usedSec: used.get(appIdentifier)?.durationSec ?? 0,
          launches: used.get(appIdentifier)?.launchCount ?? 0,
          rule: ruleFor.get(appIdentifier) ?? null,
        }))
        .sort((a, b) => b.usedSec - a.usedSec || a.displayName.localeCompare(b.displayName)),
    };
  }

  async setRule(parentId: string, childId: string, dto: SetRuleDto) {
    const { id: memberId } = await this.families.childOf(parentId, childId);
    const { appIdentifier, blocked = false, dailyMinutes = null, dayOverrides = null, allowExceptions = false, exceptionMinutes = 5, maxExceptionsPerDay = 3 } = dto;
    const blockWindows = dto.blockWindows?.map((w) => ({ days: w.days, start: w.start, end: w.end })) ?? null;
    if (!blocked && dailyMinutes === null && !Object.keys(dayOverrides ?? {}).length && !blockWindows?.length) {
      throw new BadRequestException('A rule must block, limit the time or set blocked hours');
    }
    let appName = '';
    if (appIdentifier !== WHOLE_PHONE) {
      const app = await this.apps.findOneBy({ memberId, appIdentifier });
      const kept = app ? null : await this.rules.findOneBy({ memberId, appIdentifier });
      appName = found(app?.displayName ?? kept?.appName, 'Application');
    }
    const row = { memberId, appIdentifier, appName, blocked, dailyMinutes, dayOverrides, blockWindows, allowExceptions, exceptionMinutes, maxExceptionsPerDay };
    await upsertRow(this.rules, row, ['memberId', 'appIdentifier']);
    await this.sync.bump(childId);
    return this.rules.findOneByOrFail({ memberId, appIdentifier });
  }

  async removeRule(parentId: string, childId: string, ruleId: string) {
    const { id: memberId } = await this.families.childOf(parentId, childId);
    await deleteRow(this.rules, { id: ruleId, memberId }, 'Rule');
    await this.sync.bump(childId);
  }
}
