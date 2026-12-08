import { NotFoundException } from '@nestjs/common';
import { build } from '../../../test/support/mocks';
import { Device } from '../devices/entities/device.entity';
import { FamilyMember } from '../families/entities/family-member.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { UsageRecord } from './entities/usage-record.entity';
import { UsageTrackingService } from './usage-tracking.service';

describe('UsageTrackingService', () => {
  const setup = () => {
    const notifications = { nudge: jest.fn().mockResolvedValue(undefined) };
    return build(
      UsageTrackingService,
      [UsageRecord, Device, FamilyMember],
      [{ provide: NotificationsService, useValue: notifications }],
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

  it('totals usage per day and per app', async () => {
    const { subject, repo } = await setup();
    const record = { appIdentifier: 'a', appName: 'A', localDate: '2026-12-02', durationSec: 60, launchCount: 1 };
    repo(UsageRecord).findBy.mockResolvedValue([record, { ...record, durationSec: 40 }]);
    const summary = await subject.summary('u1', { from: '2026-12-01', to: '2026-12-02' });
    expect(summary).toMatchObject({ totalSec: 100, apps: [{ durationSec: 100, launchCount: 2 }] });
    expect(summary.days).toEqual([{ date: '2026-12-01', durationSec: 0 }, { date: '2026-12-02', durationSec: 100 }]);
  });
});
