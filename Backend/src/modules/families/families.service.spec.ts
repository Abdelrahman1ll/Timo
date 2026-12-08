import { ConflictException, NotFoundException } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { build, stub } from '../../../test/support/mocks';
import { NotificationsService } from '../notifications/notifications.service';
import { SyncService } from '../sync/sync.service';
import { FamilyMember } from './entities/family-member.entity';
import { Family } from './entities/family.entity';
import { FamiliesService } from './families.service';

describe('FamiliesService', () => {
  const notifications = { pushToUser: jest.fn() };
  const sync = { bump: jest.fn() };
  const setup = async () => {
    const built = await build(FamiliesService, [Family, FamilyMember], [stub(NotificationsService, notifications), stub(SyncService, sync)]);
    built.repo(Family).findOneBy.mockResolvedValue({ id: 'f1', name: 'Home', parentId: 'u1' });
    return built;
  };
  beforeEach(() => jest.clearAllMocks());

  it('creates the family on first use', async () => {
    const { subject, repo } = await setup();
    repo(Family).findOneBy.mockResolvedValue(null);
    repo(Family).findOneByOrFail.mockResolvedValue({ id: 'f2' });
    await expect(subject.ensure('u1')).resolves.toEqual({ id: 'f2' });
    expect(repo(Family).insert).toHaveBeenCalledWith({ parentId: 'u1' });
  });

  it('lists children without anything secret', async () => {
    const { subject, repo } = await setup();
    repo(FamilyMember).find.mockResolvedValue([
      {
        childId: 'c1',
        createdAt: new Date(0),
        child: { name: 'Sam', email: 's@x.test', passwordHash: 'secret' },
        device: { id: 'd2', name: 'Phone', pushToken: 'secret' },
      },
    ]);
    const overview = await subject.overview('u1');
    expect(overview.children[0]).toMatchObject({ id: 'c1', name: 'Sam', device: { id: 'd2' } });
    expect(JSON.stringify(overview)).not.toContain('secret');
  });

  it('removes only a child of this family and tells their device', async () => {
    const { subject, repo } = await setup();
    await subject.removeChild('u1', 'c1');
    expect(repo(FamilyMember).delete).toHaveBeenCalledWith({ familyId: 'f1', childId: 'c1' });
    expect(notifications.pushToUser).toHaveBeenCalledWith('c1', { data: { type: 'FAMILY' } });
    expect(sync.bump).toHaveBeenCalledWith('c1');
  });

  it('answers 404 for a child of another family', async () => {
    const { subject, repo } = await setup();
    repo(FamilyMember).delete.mockResolvedValue({ affected: 0 });
    await expect(subject.removeChild('u1', 'c9')).rejects.toThrow(NotFoundException);
    expect(notifications.pushToUser).not.toHaveBeenCalled();
  });

  it('finds only a child of the caller family', async () => {
    const { subject, repo } = await setup();
    await expect(subject.childOf('u1', 'c9')).rejects.toThrow(NotFoundException);
    expect(repo(FamilyMember).findOne).toHaveBeenCalledWith(expect.objectContaining({ where: { familyId: 'f1', childId: 'c9' } }));
  });

  it('lists the members of the caller\u2019s own family', async () => {
    const { subject, repo } = await setup();
    repo(Family).findOneBy.mockResolvedValue({ id: 'f1' });
    await subject.members('p1');
    expect(repo(FamilyMember).find).toHaveBeenCalledWith(expect.objectContaining({ where: { familyId: 'f1' } }));
  });

  it('names the parent of a member', async () => {
    const { subject, repo } = await setup();
    await expect(subject.parentOf('m9')).resolves.toBeNull();
    repo(FamilyMember).findOne.mockResolvedValue({ childId: 'c1', family: { parentId: 'p1' }, child: { name: 'Omar' } });
    await expect(subject.parentOf('m1')).resolves.toEqual({ parentId: 'p1', childId: 'c1', childName: 'Omar' });
  });

  it('reattaches a paired child to a replacement installation and informs the parent', async () => {
    const { subject, repo } = await setup();
    repo(FamilyMember).findOne.mockResolvedValue({ id: 'm1', deviceId: 'old-device', family: { parentId: 'p1' } });
    repo(FamilyMember).update.mockResolvedValue({ affected: 1 });
    await expect(subject.reconnectDevice('c1', 'new-device')).resolves.toEqual({ connected: true });
    expect(repo(FamilyMember).update).toHaveBeenCalledWith({ id: 'm1' }, { deviceId: 'new-device' });
    expect(notifications.pushToUser).toHaveBeenCalledWith('p1', { data: { type: 'FAMILY' } });
  });

  it('refuses to connect a child twice', async () => {
    const { subject, repo, dataSource } = await setup();
    repo(FamilyMember).insert.mockRejectedValue(new QueryFailedError('insert', [], Object.assign(new Error(), { code: 'ER_DUP_ENTRY' })));
    const work = dataSource.transaction((manager: unknown) =>
      subject.addMember(manager as never, { familyId: 'f1', childId: 'c1', deviceId: 'd2' }),
    );
    await expect(work).rejects.toThrow(ConflictException);
  });
});
