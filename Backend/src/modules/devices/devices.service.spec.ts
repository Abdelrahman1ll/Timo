import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { build, stub } from '../../../test/support/mocks';
import { FamilyMember } from '../families/entities/family-member.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { SettingsService } from '../settings/settings.service';
import { DevicesService } from './devices.service';
import { Device } from './entities/device.entity';
import { hash } from 'argon2';
import { createHash } from 'node:crypto';
import { User } from '../users/entities/user.entity';

describe('DevicesService', () => {
  const notifications = {
    alert: jest.fn(async () => undefined),
    undelivered: jest.fn(async () => [{ key: 'k1', title: 'Hi', body: 'There' }]),
    appRemoved: jest.fn(async () => false),
  };
  const setup = () =>
    build(DevicesService, [Device, FamilyMember, User], [
      stub(NotificationsService, notifications),
      stub(SettingsService, { get: jest.fn(async () => ({ language: 'ar' })) }),
    ]);

  beforeEach(() => jest.clearAllMocks());

  it('does not touch another user device', async () => {
    const { subject, repo } = await setup();
    repo(Device).findOne.mockResolvedValue(null);
    await expect(subject.update('u1', 'd9', { pushToken: 'x' })).rejects.toThrow(NotFoundException);
    expect(repo(Device).update).not.toHaveBeenCalled();
  });

  it('takes a push token away from any other device', async () => {
    const { subject, repo } = await setup();
    repo(Device).findOne.mockResolvedValue({ id: 'd1', capabilities: null });
    repo(Device).findOneBy.mockResolvedValue({ id: 'd1' });
    await subject.update('u1', 'd1', { pushToken: 'token' });
    expect(repo(Device).update).toHaveBeenNthCalledWith(1, expect.anything(), { pushToken: null });
  });

  it('answers 404 when removing a missing device', async () => {
    const { subject, repo } = await setup();
    repo(Device).delete.mockResolvedValue({ affected: 0 });
    await expect(subject.remove('u1', 'd9')).rejects.toThrow('Device not found');
  });

  it('stores a parent alert when reported Device Owner uninstall protection is lost', async () => {
    const { subject, repo } = await setup();
    repo(Device).findOne.mockResolvedValue({
      id: 'd1', name: 'Phone', lastSeenAt: new Date('2026-12-01T10:00:00Z'),
      capabilities: { deviceOwner: true, uninstallBlocked: true },
    });
    repo(Device).findOneBy.mockResolvedValue({
      id: 'd1', name: 'Phone', capabilities: { deviceOwner: false, uninstallBlocked: false },
    });
    repo(FamilyMember).findOne.mockResolvedValue({
      childId: 'c1', family: { parentId: 'p1' }, child: { name: 'Omar' },
    });
    await subject.update('c1', 'd1', { capabilities: { deviceOwner: false, uninstallBlocked: false } });
    expect(notifications.alert).toHaveBeenCalledWith('p1', expect.objectContaining({
      type: 'SYSTEM',
      data: expect.objectContaining({ type: 'DEVICE_PROTECTION', childId: 'c1', deviceId: 'd1' }),
    }));
  });

  it('alerts the parent after an hour without a device check-in without asserting uninstall', async () => {
    const { subject, repo } = await setup();
    repo(Device).find.mockResolvedValue([{
      id: 'd1', name: 'Phone', lastSeenAt: new Date(Date.now() - 3_600_000),
    }]);

    repo(FamilyMember).findOne.mockResolvedValue({
      childId: 'c1', family: { parentId: 'p1' }, child: { name: 'Omar' },
    });

    await subject.alertUnreachableDevices();

    expect(notifications.alert).toHaveBeenCalledWith('p1', expect.objectContaining({
      data: expect.objectContaining({ type: 'DEVICE_UNREACHABLE', childId: 'c1', deviceId: 'd1' }),
      title: 'لا يمكن الوصول إلى هاتف Omar',
    }));
  });

  const member = { childId: 'c1', family: { parentId: 'p1' }, child: { name: 'عمر' } };

  it('tells the parent when a child phone stops checking in', async () => {
    const { subject, repo } = await setup();
    repo(Device).find.mockResolvedValue([{ id: 'd1', lastSeenAt: new Date(Date.now() - 900_000) }]);
    repo(FamilyMember).findOne.mockResolvedValue(member);
    await subject.alertOfflineDevices();
    expect(notifications.alert).toHaveBeenCalledWith('p1', expect.objectContaining({
      title: 'عمر غير متصل بالإنترنت',
      data: { type: 'DEVICE_OFFLINE', childId: 'c1', deviceId: 'd1' },
    }));
  });

  it('accepts a heartbeat only with the token it issued, and reports the phone back online', async () => {
    const { subject, repo } = await setup();
    repo(Device).findOne.mockResolvedValue({ id: 'd1' });
    repo(Device).findOneBy.mockResolvedValue({ id: 'd1' });
    const { token } = await subject.heartbeatToken('c1', 'd1');
    const stored = repo(Device).update.mock.calls[0][1].heartbeatTokenHash;
    repo(Device).findOne.mockResolvedValue({ id: 'd1', heartbeatTokenHash: stored, offlineSince: new Date() });
    repo(FamilyMember).findOne.mockResolvedValue(member);

    await expect(subject.heartbeat('d1', 'guess')).rejects.toThrow('Unauthorized');
    expect(notifications.alert).not.toHaveBeenCalled();
    // What push could not deliver rides on the reply, for phones without Google services.
    await expect(subject.heartbeat('d1', token)).resolves.toEqual({ notices: [{ key: 'k1', title: 'Hi', body: 'There' }] });
    expect(notifications.alert).toHaveBeenCalledWith('p1', expect.objectContaining({ title: 'عمر رجع متصلًا بالإنترنت' }));
  });

  it('tells the parent the app was removed, not merely offline, when its push token is refused', async () => {
    notifications.appRemoved.mockResolvedValue(true);
    const { subject, repo } = await setup();
    repo(Device).find.mockResolvedValue([{ id: 'd1', lastSeenAt: new Date(0) }]);
    repo(FamilyMember).findOne.mockResolvedValue({ childId: 'c1', family: { parentId: 'p1' }, child: { name: 'عمر' } });
    for (const run of [() => subject.alertOfflineDevices(), () => subject.findRemovedApps()]) {
      notifications.alert.mockClear();
      await run();
      expect(notifications.alert).toHaveBeenCalledWith(
        'p1',
        expect.objectContaining({ title: 'تيمو اتمسح من هاتف عمر', dedupeKey: 'device-app-removed:d1:0' }),
      );
    }
    notifications.appRemoved.mockResolvedValue(false);
  });

  describe('a phone linked to a child', () => {
    const device = { installationId: 'install-1', name: 'Phone', platform: 'ANDROID' as const };

    it('refuses another account and tells the parent', async () => {
      const { subject, repo } = await setup();
      repo(Device).find.mockResolvedValue([{ id: 'd1' }]);
      repo(FamilyMember).findOne.mockResolvedValue({ childId: 'c1', deviceId: 'd1', family: { parentId: 'p1' }, child: { name: 'Omar' } });
      await expect(subject.refuseOtherAccount(device, 'someone-else')).rejects.toThrow(ForbiddenException);
      expect(notifications.alert).toHaveBeenCalledWith('p1', expect.objectContaining({
        data: expect.objectContaining({ type: 'CHILD_OTHER_ACCOUNT', childId: 'c1' }),
      }));
    });

    it('lets the child sign in again and ignores phones nobody supervises', async () => {
      const { subject, repo } = await setup();
      repo(Device).find.mockResolvedValue([{ id: 'd1' }]);
      repo(FamilyMember).findOne.mockResolvedValue({ childId: 'c1', deviceId: 'd1' });
      await expect(subject.refuseOtherAccount(device, 'c1')).resolves.toBeUndefined();
      repo(FamilyMember).findOne.mockResolvedValue(null);
      await expect(subject.refuseOtherAccount(device, 'x')).resolves.toBeUndefined();
      expect(notifications.alert).not.toHaveBeenCalled();
    });

    it('removes the phone of someone nobody supervises without asking', async () => {
      const { subject, repo } = await setup();
      repo(Device).findOne.mockResolvedValue({ id: 'd1' });
      await subject.remove('u1', 'd1');
      expect(repo(Device).delete).toHaveBeenCalled();
      expect(notifications.alert).not.toHaveBeenCalled();
    });
  });

  describe('parent approval', () => {
    const supervised = { childId: 'c1', family: { parentId: 'p1' }, child: { name: 'Omar' } };
    const withParent = async () => {
      const built = await setup();
      built.repo(FamilyMember).findOne.mockResolvedValue(supervised);
      built.repo(User).findOne.mockResolvedValue({ id: 'p1', passwordHash: await hash('parent-pass') });
      return built;
    };
    const told = (type: string) =>
      expect(notifications.alert).toHaveBeenCalledWith('p1', expect.objectContaining({ data: expect.objectContaining({ type, childId: 'c1' }) }));

    it('lets anyone nobody supervises through, and tells no one', async () => {
      const { subject } = await setup();
      await expect(subject.approveChildAction('u1', 'DELETE_ACCOUNT')).resolves.toBe(false);
      expect(notifications.alert).not.toHaveBeenCalled();
    });

    it('refuses a supervised child without the parent password and tells the parent', async () => {
      const { subject } = await withParent();
      await expect(subject.approveChildAction('c1', 'SIGN_OUT')).rejects.toThrow('Parent password required');
      told('CHILD_ASKED_SIGN_OUT');
    });

    it('refuses the child’s own or a wrong password and tells the parent', async () => {
      const { subject } = await withParent();
      await expect(subject.approveChildAction('c1', 'DELETE_ACCOUNT', 'child-pass')).rejects.toThrow(ForbiddenException);
      told('CHILD_WRONG_DELETE_ACCOUNT');
    });

    it('allows it with the parent password and tells the parent', async () => {
      const { subject } = await withParent();
      await expect(subject.approveChildAction('c1', 'DELETE_ACCOUNT', 'parent-pass')).resolves.toBe(true);
      told('CHILD_APPROVED_DELETE_ACCOUNT');
    });

    it('still refuses when telling the parent fails', async () => {
      const { subject } = await withParent();
      notifications.alert.mockRejectedValueOnce(new Error('down'));
      await expect(subject.approveChildAction('c1', 'SIGN_OUT', 'wrong')).rejects.toThrow(ForbiddenException);
    });

    it('keeps a supervised child’s phone unless the parent password is given', async () => {
      const { subject, repo } = await withParent();
      repo(Device).findOne.mockResolvedValue({ id: 'd2' });
      await expect(subject.remove('c1', 'd2')).rejects.toThrow(ForbiddenException);
      expect(repo(Device).delete).not.toHaveBeenCalled();
      await subject.remove('c1', 'd2', 'parent-pass');
      expect(repo(Device).delete).toHaveBeenCalled();
    });

    it('tells the parent what the phone saw the child try, once a minute', async () => {
      const { subject, repo } = await withParent();
      repo(Device).findOne.mockResolvedValue({ id: 'd1', userId: 'c1', offlineSince: null, heartbeatTokenHash: createHash('sha256').update('t').digest('hex') });
      await subject.heartbeat('d1', 't', 'UNINSTALL');
      expect(notifications.alert).toHaveBeenCalledWith('p1', expect.objectContaining({
        data: expect.objectContaining({ type: 'CHILD_ASKED_UNINSTALL' }),
        dedupeKey: expect.stringMatching(/^child-attempt:d1:UNINSTALL:\d+$/),
      }));
    });
  });
});
