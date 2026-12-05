import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { build, stub, user } from '../../../test/support/mocks';
import { FamiliesService } from '../families/families.service';
import { NotificationsService } from '../notifications/notifications.service';
import { SyncService } from '../sync/sync.service';
import { UserSettings } from '../settings/entities/user-settings.entity';
import { User } from '../users/entities/user.entity';
import { PairingCode } from './entities/pairing-code.entity';
import { PairingRequest } from './entities/pairing-request.entity';
import { hashCode } from './helpers/pairing-code';
import { PairingService } from './pairing.service';

describe('PairingService', () => {
  const families = {
    ensure: jest.fn(),
    byId: jest.fn(),
    membership: jest.fn(),
    addMember: jest.fn(),
    overview: jest.fn(),
  };
  const notifications = { pushToUser: jest.fn() };
  const sync = { bump: jest.fn() };
  const setup = () =>
    build(PairingService, [PairingCode, PairingRequest, User, UserSettings], [
      stub(FamiliesService, families),
      stub(NotificationsService, notifications),
      stub(SyncService, sync),
    ]);

  beforeEach(() => {
    jest.resetAllMocks();
    families.ensure.mockResolvedValue({ id: 'f1' });
    families.byId.mockResolvedValue({ parentId: 'p1' });
    families.membership.mockResolvedValue(null);
  });

  it('stores only the hash of a new code and withdraws the old one', async () => {
    const { subject, repo } = await setup();
    const { code, expiresAt } = await subject.createCode('p1');
    expect(repo(PairingCode).delete).toHaveBeenCalledWith({ familyId: 'f1' });
    expect(repo(PairingCode).insert).toHaveBeenCalledWith({ familyId: 'f1', codeHash: hashCode(code), expiresAt });
    expect(expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('refuses an unknown or expired code', async () => {
    const { subject, repo } = await setup();
    await expect(subject.request(user, 'ABCDEFGH')).rejects.toThrow(NotFoundException);
    expect(repo(PairingRequest).insert).not.toHaveBeenCalled();
  });

  it('lets a code be claimed only once', async () => {
    const { subject, repo } = await setup();
    repo(PairingCode).findOneBy.mockResolvedValue({ id: 'c', familyId: 'f1' });
    repo(PairingCode).update.mockResolvedValue({ affected: 0 });
    await expect(subject.request(user, 'ABCDEFGH')).rejects.toThrow(NotFoundException);
    expect(repo(PairingRequest).insert).not.toHaveBeenCalled();
  });

  it('files a request from the signed-in device and tells the parent, connecting nothing', async () => {
    const { subject, repo } = await setup();
    repo(PairingCode).findOneBy.mockResolvedValue({ id: 'c', familyId: 'f1' });
    repo(User).findOneByOrFail.mockResolvedValue({ name: 'Sam' });
    await subject.request(user, 'ABCDEFGH');
    expect(repo(PairingRequest).insert).toHaveBeenCalledWith({ familyId: 'f1', childId: 'u1', deviceId: 'd1' });
    expect(notifications.pushToUser).toHaveBeenCalledWith('p1', expect.objectContaining({ data: { type: 'FAMILY' } }));
    expect(families.addMember).not.toHaveBeenCalled();
  });

  it('needs a device and an unconnected child', async () => {
    const { subject } = await setup();
    await expect(subject.request({ ...user, deviceId: null }, 'ABCDEFGH')).rejects.toThrow(BadRequestException);
    families.membership.mockResolvedValue({ parentName: 'Mum' });
    await expect(subject.request(user, 'ABCDEFGH')).rejects.toThrow(ConflictException);
  });

  it('connects the child only on approval', async () => {
    const { subject, repo } = await setup();
    repo(PairingRequest).findOneByOrFail.mockResolvedValue({ childId: 'c1', deviceId: 'd2' });
    await subject.reject('p1', 'r1');
    expect(families.addMember).not.toHaveBeenCalled();
    expect(sync.bump).not.toHaveBeenCalled();
    await subject.approve('p1', 'r1');
    expect(sync.bump).toHaveBeenCalledWith('c1');
    expect(families.addMember).toHaveBeenCalledWith(expect.anything(), { familyId: 'f1', childId: 'c1', deviceId: 'd2' });
    expect(notifications.pushToUser).toHaveBeenLastCalledWith('c1', { data: { type: 'FAMILY' } });
  });

  it('cannot decide a request of another family', async () => {
    const { subject, repo } = await setup();
    repo(PairingRequest).update.mockResolvedValue({ affected: 0 });
    await expect(subject.approve('p1', 'r9')).rejects.toThrow(NotFoundException);
    expect(families.addMember).not.toHaveBeenCalled();
  });
});
