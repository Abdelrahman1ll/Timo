import { NotFoundException } from '@nestjs/common';
import { build } from '../../../test/support/mocks';
import { Device } from '../devices/entities/device.entity';
import { FamilyMember } from '../families/entities/family-member.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { ParentalRule } from '../restrictions/entities/parental-rule.entity';
import { SettingsService } from '../settings/settings.service';
import { UsageRecord } from './entities/usage-record.entity';
import { UsageTrackingService } from './usage-tracking.service';

describe('UsageTrackingService', () => {
  const setup = () => {
    const notifications = { nudge: jest.fn().mockResolvedValue(undefined), alert: jest.fn().mockResolvedValue(undefined) };
    return build(
      UsageTrackingService,
      [UsageRecord, Device, FamilyMember, ParentalRule],
      [
        { provide: NotificationsService, useValue: notifications },
        { provide: SettingsService, useValue: { get: jest.fn(async () => ({ language: 'ar' })) } },
      ],
    ).then((built) => ({ ...built, notifications }));
  };

  it('refuses records for a device the caller does not own', async () => {
    const { subject, repo } = await setup();
    repo(Device).existsBy.mockResolvedValue(false);
    await expect(subject.ingest('u1', { deviceId: 'd9', records: [] })).rejects.toThrow(NotFoundException);
  });

  it('nudges the parent immediately when a child usage report changes', async () => {
    const { subject, repo, notifications } = await setup();
    repo(FamilyMember).findOne.mockResolvedValue({ family: { parentId: 'p1' } });

    await subject.ingest('c1', {
      deviceId: 'd1',
      records: [{ appIdentifier: 'a', appName: 'A', localDate: '2026-12-02', durationSec: 60 }],
    });

    expect(notifications.nudge).toHaveBeenCalledWith('p1', { type: 'FAMILY' });
  });

  it('does not send a redundant nudge when an uploaded total has not changed', async () => {
    const { subject, repo, notifications } = await setup();
    repo(UsageRecord).findOneBy.mockResolvedValue({
      appName: 'A',
      durationSec: 60,
      launchCount: 0,
    });

    await subject.ingest('c1', {
      deviceId: 'd1',
      records: [{ appIdentifier: 'a', appName: 'A', localDate: '2026-12-02', durationSec: 60 }],
    });

    expect(notifications.nudge).not.toHaveBeenCalled();
  });

  it('stores a parent alert when whole-phone usage reaches its daily allowance', async () => {
    const { subject, repo, notifications } = await setup();
    repo(FamilyMember).findOne.mockResolvedValue({
      id: 'm1',
      family: { parentId: 'p1' },
      child: { name: 'Omar' },
    });
    repo(ParentalRule).findOneBy.mockResolvedValue({
      id: 'r1',
      memberId: 'm1',
      appIdentifier: '*',
      blocked: false,
      dailyMinutes: 60,
      dayOverrides: null,
      updatedAt: new Date('2026-12-02T00:00:00Z'),
    });
    repo(UsageRecord).findBy.mockResolvedValue([{ durationSec: 3600 }]);

    await subject.ingest('c1', {
      deviceId: 'd1',
      records: [{ appIdentifier: 'a', appName: 'A', localDate: '2026-12-02', durationSec: 3600 }],
    });

    expect(notifications.alert).toHaveBeenCalledWith('p1', expect.objectContaining({
      type: 'LIMIT_REACHED',
      data: { type: 'PHONE_LIMIT_REACHED', childId: 'c1', deviceId: 'd1', localDate: '2026-12-02' },
      dedupeKey: expect.stringContaining('phone-limit:r1:'),
    }));
  });

  it('totals usage per day and per app', async () => {
    const { subject, repo } = await setup();
    const record = { appIdentifier: 'a', appName: 'A', localDate: '2026-12-02', durationSec: 60, launchCount: 1 };
    repo(UsageRecord).findBy.mockResolvedValue([record, { ...record, durationSec: 40 }]);
    const summary = await subject.summary('u1', { from: '2026-12-01', to: '2026-12-02' });
    expect(summary).toMatchObject({ totalSec: 100, apps: [{ durationSec: 100, launchCount: 2 }] });
    expect(summary.days).toEqual([{ date: '2026-12-01', durationSec: 0 }, { date: '2026-12-02', durationSec: 100 }]);
  });
});
