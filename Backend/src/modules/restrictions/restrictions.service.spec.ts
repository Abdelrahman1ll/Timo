import { BadRequestException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { build, stub, user } from '../../../test/support/mocks';
import { FamiliesService } from '../families/families.service';
import { SettingsService } from '../settings/settings.service';
import { SyncService } from '../sync/sync.service';
import { UsageRecord } from '../usage-tracking/entities/usage-record.entity';
import { ChildApp } from './entities/child-app.entity';
import { ParentalRule } from './entities/parental-rule.entity';
import { RestrictionsService } from './restrictions.service';

describe('RestrictionsService', () => {
  const families = { memberByChild: jest.fn(), childOf: jest.fn(), reconnectDevice: jest.fn() };
  const sync = { bump: jest.fn() };
  const setup = () =>
    build(RestrictionsService, [ChildApp, ParentalRule, UsageRecord], [
      stub(FamiliesService, families),
      stub(SettingsService, { get: jest.fn(async () => ({ timezone: 'UTC' })) }),
      stub(SyncService, sync),
    ]);
  const member = {
    id: 'm1',
    deviceId: 'd1',
    child: { name: 'Omar' },
    device: { id: 'd1', platform: 'ANDROID', lastSyncAt: null, capabilities: { usageAccess: true, overlay: false, monitoring: true } },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    families.memberByChild.mockResolvedValue(member);
    families.childOf.mockResolvedValue(member);
    families.reconnectDevice.mockResolvedValue({ connected: true });
  });

  it('reattaches a child account to its current installation', async () => {
    const { subject } = await setup();
    await expect(subject.reconnectDevice({ ...user, role: 'CHILD', deviceId: 'new-device' })).resolves.toEqual({ connected: true });
    expect(families.reconnectDevice).toHaveBeenCalledWith(user.id, 'new-device');
  });

  it('takes the app list only from the connected device', async () => {
    const { subject, repo } = await setup();
    await expect(subject.reportApps({ ...user, deviceId: 'other' }, { apps: [] })).rejects.toThrow(ForbiddenException);
    families.memberByChild.mockResolvedValue(null);
    await expect(subject.reportApps(user, { apps: [] })).rejects.toThrow(ForbiddenException);
    expect(repo(ChildApp).delete).not.toHaveBeenCalled();
  });

  it('replaces the list, one row per app', async () => {
    const { subject, repo } = await setup();
    const app = { appIdentifier: 'a.b', displayName: 'B' };
    await expect(subject.reportApps(user, { apps: [app, app] })).resolves.toEqual({ accepted: 1 });
    expect(repo(ChildApp).delete).toHaveBeenCalledWith({ memberId: 'm1' });
    expect(repo(ChildApp).insert).toHaveBeenCalledWith([{ memberId: 'm1', ...app, category: null, isSystem: false }]);
  });

  it('reports usage, rules and whether the phone can enforce them', async () => {
    const { subject, repo } = await setup();
    repo(ChildApp).find.mockResolvedValue([{ appIdentifier: 'a', displayName: 'A', category: null }]);
    repo(ParentalRule).findBy.mockResolvedValue([
      { appIdentifier: '*', dailyMinutes: 60 },
    ]);
    repo(UsageRecord).findBy.mockResolvedValue([{ appIdentifier: 'a', durationSec: 90, launchCount: 2 }]);
    const overview = await subject.overview('p1', 'c1');
    expect(overview).toMatchObject({ childName: 'Omar', protectionActive: false, totalSec: 90, phoneRule: { dailyMinutes: 60 } });
    expect(overview.apps.map((a) => [a.appIdentifier, a.usedSec, !!a.rule])).toEqual([['a', 90, false]]);
  });

  it('removes rules for apps no longer installed and syncs the child', async () => {
    const { subject, repo } = await setup();
    repo(ParentalRule).delete.mockResolvedValue({ affected: 1 });
    await subject.reportApps(user, { apps: [{ appIdentifier: 'kept', displayName: 'Kept' }] });
    expect(repo(ParentalRule).delete).toHaveBeenCalledWith(expect.objectContaining({ memberId: 'm1' }));
    expect(sync.bump).toHaveBeenCalledWith(user.id, user.deviceId);
  });

  it('refuses a rule that restricts nothing', async () => {
    const { subject, repo } = await setup();
    await expect(subject.setRule('p1', 'c1', { appIdentifier: '*' })).rejects.toThrow(BadRequestException);
    expect(repo(ParentalRule).insert).not.toHaveBeenCalled();
  });

  it('refuses an app the child does not have', async () => {
    const { subject } = await setup();
    await expect(subject.setRule('p1', 'c1', { appIdentifier: 'x', blocked: true })).rejects.toThrow(NotFoundException);
  });

  it('saves the whole rule and sends it to the child', async () => {
    const { subject, repo } = await setup();
    repo(ParentalRule).update.mockResolvedValue({ affected: 0 });
    await subject.setRule('p1', 'c1', { appIdentifier: '*', dailyMinutes: 120 });
    expect(repo(ParentalRule).insert).toHaveBeenCalledWith(
      expect.objectContaining({ memberId: 'm1', blocked: false, dailyMinutes: 120, blockWindows: null }),
    );
    expect(sync.bump).toHaveBeenCalledWith('c1');
  });

  it('removes only a rule of this child', async () => {
    const { subject, repo } = await setup();
    repo(ParentalRule).delete.mockResolvedValue({ affected: 0 });
    await expect(subject.removeRule('p1', 'c1', 'r9')).rejects.toThrow(NotFoundException);
    expect(sync.bump).not.toHaveBeenCalled();
  });
});
