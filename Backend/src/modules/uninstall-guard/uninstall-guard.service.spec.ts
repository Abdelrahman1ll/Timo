import { ConflictException, ForbiddenException, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { hash } from 'argon2';
import { build, stub } from '../../../test/support/mocks';
import { DevicesService } from '../devices/devices.service';
import { Device } from '../devices/entities/device.entity';
import { FamilyMember } from '../families/entities/family-member.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { User } from '../users/entities/user.entity';
import { RemovalAuthorization } from './entities/removal-authorization.entity';
import { UninstallGuardService } from './uninstall-guard.service';

describe('UninstallGuardService', () => {
  const notifications = { pushToDevice: jest.fn(async () => true) };
  const devices = { approveChildAction: jest.fn(async (_child: string, _action: string, password?: string) => {
    if (password !== 'parent-secret') throw new ForbiddenException('Incorrect parent password');
    return true;
  }) };
  const setup = async () => {
    const built = await build(UninstallGuardService, [FamilyMember, User, Device, RemovalAuthorization], [
      stub(NotificationsService, notifications),
      stub(DevicesService, devices),
    ]);
    built.repo(User).findOne.mockResolvedValue({ id: 'p1', passwordHash: await hash('parent-secret') });
    built.repo(FamilyMember).findOne.mockResolvedValue({ childId: 'c1', deviceId: 'd1', family: { parentId: 'p1' } });
    built.repo(Device).findOne.mockResolvedValue({
      id: 'd1', platform: 'ANDROID', pushToken: 'push-token',
      capabilities: { deviceOwner: true, uninstallBlocked: true },
    });
    return built;
  };

  beforeEach(() => jest.clearAllMocks());

  it('accepts only the parent’s password on the child’s phone, and says what it was for', async () => {
    const { subject } = await setup();
    await expect(subject.verifyForChild('c1', 'parent-secret')).resolves.toBeUndefined();
    expect(devices.approveChildAction).toHaveBeenLastCalledWith('c1', 'UNINSTALL', 'parent-secret');
    await expect(subject.verifyForChild('c1', 'guess', 'PERMISSIONS')).rejects.toThrow(ForbiddenException);
    expect(devices.approveChildAction).toHaveBeenLastCalledWith('c1', 'PERMISSIONS', 'guess');
    devices.approveChildAction.mockResolvedValueOnce(false);
    await expect(subject.verifyForChild('c9', 'parent-secret')).rejects.toThrow(ForbiddenException);
  });

  it('rejects invalid parent credentials', async () => {
    const { subject } = await setup();
    await expect(subject.authorizeRemoval('p1', 'c1', 'guess')).rejects.toThrow(ForbiddenException);
    expect(notifications.pushToDevice).not.toHaveBeenCalled();
  });

  it('requires the requesting parent to own the child relationship', async () => {
    const { subject, repo } = await setup();
    repo(FamilyMember).findOne.mockResolvedValue({ childId: 'c1', deviceId: 'd1', family: { parentId: 'other' } });
    await expect(subject.authorizeRemoval('p1', 'c1', 'parent-secret')).rejects.toThrow(NotFoundException);
  });

  it('refuses to issue a grant unless Android Device Owner policy blocks uninstall', async () => {
    const { subject, repo } = await setup();
    repo(Device).findOne.mockResolvedValue({
      id: 'd1', platform: 'ANDROID', pushToken: 'push-token', capabilities: { deviceOwner: false, uninstallBlocked: false },
    });
    await expect(subject.authorizeRemoval('p1', 'c1', 'parent-secret')).rejects.toThrow(ConflictException);
  });

  it('delivers a random one-time grant to only the linked child device', async () => {
    const { subject, repo } = await setup();
    const result = await subject.authorizeRemoval('p1', 'c1', 'parent-secret');
    const token = notifications.pushToDevice.mock.calls[0][2].data.token;
    expect(result.expiresAt.getTime()).toBeGreaterThan(Date.now());
    expect(token).toMatch(/^[a-f0-9]{64}$/);
    expect(repo(RemovalAuthorization).insert).toHaveBeenCalledWith(expect.objectContaining({
      parentId: 'p1', childId: 'c1', deviceId: 'd1', consumedAt: null, expiresAt: result.expiresAt,
      tokenHash: expect.not.stringContaining(token),
    }));
    expect(notifications.pushToDevice).toHaveBeenCalledWith('c1', 'd1', {
      data: { type: 'UNINSTALL_AUTHORIZATION', token },
    });
  });

  it('consumes a grant only for its child and exact device, once', async () => {
    const { subject, repo } = await setup();
    const token = 'ab'.repeat(32);
    const expiresAt = new Date(Date.now() + 60_000);
    repo(RemovalAuthorization).findOne
      .mockResolvedValueOnce({ id: 'a1', expiresAt })
      .mockResolvedValueOnce(null);
    await expect(subject.consumeRemovalAuthorization({ id: 'c1', sessionId: 's1', deviceId: 'd1' }, token))
      .resolves.toEqual({ expiresAt });
    expect(repo(RemovalAuthorization).update).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'a1', childId: 'c1', deviceId: 'd1' }),
      expect.objectContaining({ consumedAt: expect.any(Date) }),
    );
    await expect(subject.consumeRemovalAuthorization({ id: 'c1', sessionId: 's1', deviceId: 'd1' }, token))
      .rejects.toThrow(ForbiddenException);
  });

  it('does not report success when the child device cannot receive the grant', async () => {
    const { subject } = await setup();
    notifications.pushToDevice.mockResolvedValue(false);
    await expect(subject.authorizeRemoval('p1', 'c1', 'parent-secret')).rejects.toThrow(ServiceUnavailableException);
  });
});
