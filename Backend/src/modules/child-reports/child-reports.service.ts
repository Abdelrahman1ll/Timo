import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Between, Repository } from 'typeorm';
import { assertRange, type RangeQueryDto } from '../../common/range.dto';
import { addDays, dateRange, todayIn, zonedToUtc } from '../../common/time';
import { ParentAlarm } from '../alarms/entities/parent-alarm.entity';
import { allowanceFor } from '../app-limits/helpers/limit-rules';
import { ChildTasksService } from '../child-tasks/child-tasks.service';
import { OFFLINE_AFTER_MS } from '../devices/devices.service';
import { FamiliesService } from '../families/families.service';
import type { FamilyMember } from '../families/entities/family-member.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { ParentalRule } from '../restrictions/entities/parental-rule.entity';
import { SettingsService } from '../settings/settings.service';
import { occurrencesOn, TasksService } from '../tasks/tasks.service';
import { UsageRecord } from '../usage-tracking/entities/usage-record.entity';
import { appUsage, remaining, screenByDay, violations } from './helpers/usage-report';

/** A month and a little: the longest period the pages ask for. */
const MAX_DAYS = 62;

@Injectable()
export class ChildReportsService {
  constructor(
    @InjectRepository(UsageRecord) private readonly usage: Repository<UsageRecord>,
    @InjectRepository(ParentalRule) private readonly rules: Repository<ParentalRule>,
    @InjectRepository(ParentAlarm) private readonly alarms: Repository<ParentAlarm>,
    private readonly families: FamiliesService,
    private readonly childTasks: ChildTasksService,
    private readonly tasks: TasksService,
    private readonly settings: SettingsService,
    private readonly notifications: NotificationsService,
  ) {}

  /** What both views need about one child. Nothing from before the connection is shown. */
  private async context(member: FamilyMember) {
    const { timezone } = await this.settings.get(member.childId);
    const rules = await this.rules.findBy({ memberId: member.id });
    return {
      timezone,
      today: todayIn(timezone),
      since: todayIn(timezone, member.createdAt),
      rules: rules.map((rule) => ({ ...rule, since: todayIn(timezone, rule.updatedAt) })),
    };
  }

  /** Usage of the connected phone only. */
  private records(member: FamilyMember, from: string, to: string) {
    if (!member.deviceId || from > to) return Promise.resolve([] as UsageRecord[]);
    return this.usage.findBy({ userId: member.childId, deviceId: member.deviceId, localDate: Between(from, to) });
  }

  /** Every child at a glance. */
  async dashboard(parentId: string) {
    const members = await this.families.members(parentId);
    return { children: await Promise.all(members.map((member) => this.summary(parentId, member))) };
  }

  private async summary(parentId: string, member: FamilyMember) {
    const { today, since, rules } = await this.context(member);
    const weekStart = [addDays(today, -6), since].sort()[1];
    const [week, { summary: tasks }, alarms, connected] = await Promise.all([
      this.records(member, weekStart, today),
      this.childTasks.overview(parentId, member.childId),
      this.alarms.findBy({ memberId: member.id }),
      member.deviceId ? this.notifications.isOnline(member.childId, member.deviceId) : false,
    ]);
    const heartbeat = member.device?.lastHeartbeatAt;
    const beating = !!heartbeat && !member.device?.offlineSince && Date.now() - heartbeat.getTime() < OFFLINE_AFTER_MS;
    // The app may be closed while the phone is online, which its background service reports.
    const online = connected || beating;
    const todays = week.filter((r) => r.localDate === today);
    const { device } = member;
    const capabilities = device?.capabilities ?? null;
    const wholePhoneRule = rules.find((rule) => rule.appIdentifier === '*');
    const usedSec = todays.length ? todays.reduce((sum, record) => sum + record.durationSec, 0) : null;
    const dailyMinutes = wholePhoneRule
      ? wholePhoneRule.blocked
        ? 0
        : allowanceFor(wholePhoneRule, today)
      : null;
    const expired = dailyMinutes === 0 || (dailyMinutes !== null && usedSec !== null && usedSec >= dailyMinutes * 60);
    const managedPhoneLimit =
      capabilities?.deviceOwner === true &&
      capabilities.servicesProtected === true &&
      capabilities.usageAccess === true &&
      capabilities.overlay === true &&
      capabilities.monitoring === true &&
      (!expired || capabilities.wholePhoneLimitActive === true);
    const enforcement = !wholePhoneRule
      ? 'DISABLED'
      : device?.platform === 'IOS'
        ? 'UNAVAILABLE'
        : managedPhoneLimit
          ? 'ENFORCED'
          : capabilities?.usageAccess && capabilities.overlay && capabilities.monitoring
            ? 'PARTIAL'
            : 'UNAVAILABLE';
    return {
      id: member.childId,
      name: member.child!.name,
      device: device
        ? {
            name: device.name,
            platform: device.platform,
            lastSeenAt: device.lastSeenAt,
            lastSyncAt: device.lastSyncAt,
            online,
            offlineSince: online ? null : (device.offlineSince ?? null),
            status: online ? 'ACTIVE' : Date.now() - device.lastSeenAt.getTime() >= 60 * 60_000 ? 'UNREACHABLE' : 'TEMPORARILY_OFFLINE',
            removalProtectionActive: device.platform === 'ANDROID' && capabilities?.deviceOwner === true && capabilities.uninstallBlocked === true,
          }
        : null,
      protectionActive: !!(capabilities?.usageAccess && capabilities.overlay && capabilities.monitoring),
      deviceUsageLimit: {
        enabled: !!wholePhoneRule,
        dailyMinutes,
        usedSec,
        remainingSec: dailyMinutes === 0 ? 0 : dailyMinutes === null || usedSec === null ? null : Math.max(0, dailyMinutes * 60 - usedSec),
        expired,
        enforcement,
      },
      screenSec: todays.length ? todays.reduce((sum, r) => sum + r.durationSec, 0) : null,
      topApps: appUsage(todays, [today]).slice(0, 3).map(({ daily: _daily, ...app }) => app),
      restrictions: remaining(todays, rules, today),
      weekViolations: violations(week, rules, dateRange(weekStart, today)).length,
      tasks,
      alarms: {
        waiting: alarms.filter((a) => a.nextAt !== null).length,
        unconfirmed: alarms.filter((a) => a.sendCount > a.receivedSends).length,
      },
    };
  }

  /** Activity over a day, a week or a month. */
  async report(parentId: string, childId: string, range: RangeQueryDto) {
    assertRange(range, MAX_DAYS);
    const { from, to } = range;
    const member = await this.families.childOf(parentId, childId);
    const { timezone, today, since, rules } = await this.context(member);
    const days = dateRange(from, to);
    // The part of the period that has both happened and been connected.
    const known = days.filter((date) => date >= since && date <= today);
    const [first, last] = [known[0] ?? to, known.at(-1) ?? from];
    const [records, assigned, alarms] = await Promise.all([
      this.records(member, first, last),
      known.length ? this.tasks.candidates(childId, first, last) : [],
      known.length
        ? this.alarms.findBy({
            memberId: member.id,
            lastSentAt: Between(zonedToUtc(first, '00:00', timezone), zonedToUtc(addDays(last, 1), '00:00', timezone)),
          })
        : [],
    ]);
    const exceeded = violations(records, rules, known);
    const screen = screenByDay(records, from, to).map((day) => ({
      ...day,
      violations: exceeded.filter((v) => v.date === day.date).length,
    }));
    const measured = screen.flatMap((day) => (day.screenSec === null ? [] : [day.screenSec]));
    const totalSec = measured.reduce((a, b) => a + b, 0);
    const mine = assigned.filter((task) => task.assignedMemberId === member.id);
    const occurrences = known.flatMap((date) => occurrencesOn(mine, date));
    return {
      childName: member.child!.name,
      from,
      to,
      today,
      connectedSince: since,
      days: screen,
      totals: {
        screenSec: totalSec,
        averageSec: measured.length ? Math.round(totalSec / measured.length) : null,
        violations: exceeded.length,
        tasksDone: occurrences.filter((t) => t.completed).length,
        tasksTotal: occurrences.length,
        alarmsSent: alarms.length,
        alarmsReceived: alarms.filter((a) => a.receivedSends >= a.sendCount).length,
      },
      apps: appUsage(records, days),
      violations: exceeded,
      restrictions: days.includes(today) ? remaining(records, rules, today) : [],
    };
  }
}
