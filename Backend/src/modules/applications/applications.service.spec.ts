import { NotFoundException } from '@nestjs/common';
import { build, stub, user } from '../../../test/support/mocks';
import { Device } from '../devices/entities/device.entity';
import { SyncService } from '../sync/sync.service';
import { ApplicationsService } from './applications.service';
import { AppGroup } from './entities/app-group.entity';
import { Application } from './entities/application.entity';

describe('ApplicationsService', () => {
  const sync = { bump: jest.fn() };
  const setup = () => build(ApplicationsService, [Application, AppGroup, Device], [stub(SyncService, sync)]);
  beforeEach(() => jest.clearAllMocks());

  it('refuses a group that belongs to someone else', async () => {
    const { subject, repo } = await setup();
    repo(AppGroup).existsBy.mockResolvedValue(false);
    await expect(subject.update(user, 'a1', { groupId: 'theirs' })).rejects.toThrow(NotFoundException);
    expect(sync.bump).not.toHaveBeenCalled();
  });

  it('refuses to group applications the caller does not own', async () => {
    const { subject, repo } = await setup();
    repo(Application).countBy.mockResolvedValue(1);
    await expect(subject.createGroup(user, { name: 'Fun', applicationIds: ['a', 'b'] })).rejects.toThrow('Application not found');
    expect(repo(AppGroup).insert).not.toHaveBeenCalled();
  });

  it('returns an existing group when a create is replayed', async () => {
    const { subject, repo } = await setup();
    repo(AppGroup).findOne.mockResolvedValue({ id: 'g1' });
    await expect(subject.createGroup(user, { id: 'g1', name: 'Fun' })).resolves.toEqual({ id: 'g1' });
    expect(repo(AppGroup).insert).not.toHaveBeenCalled();
  });
});
