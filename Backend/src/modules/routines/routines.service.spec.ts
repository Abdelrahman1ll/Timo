import { ConflictException, NotFoundException } from '@nestjs/common';
import { build, stub, user } from '../../../test/support/mocks';
import { SyncService } from '../sync/sync.service';
import { RoutineItemCompletion } from './entities/routine-item-completion.entity';
import { RoutineItem } from './entities/routine-item.entity';
import { Routine } from './entities/routine.entity';
import { RoutinesService } from './routines.service';

describe('RoutinesService', () => {
  const setup = () => build(RoutinesService, [Routine, RoutineItem, RoutineItemCompletion], [stub(SyncService, { bump: jest.fn() })]);

  it('refuses an id that belongs to another user', async () => {
    const { subject, repo } = await setup();
    repo(Routine).findOne.mockResolvedValue({ id: 'r1', userId: 'other' });
    await expect(subject.create(user, { id: 'r1', name: 'x' })).rejects.toThrow(ConflictException);
  });

  it('cannot complete an item of someone else', async () => {
    const { subject, repo } = await setup();
    repo(RoutineItem).existsBy.mockResolvedValue(false);
    await expect(subject.setCompleted(user, 'i9', '2026-12-05', true)).rejects.toThrow(NotFoundException);
  });

  it('removes a completion when an item is reopened', async () => {
    const { subject, repo } = await setup();
    await subject.setCompleted(user, 'i1', '2026-12-05', false);
    expect(repo(RoutineItemCompletion).delete).toHaveBeenCalledWith({ itemId: 'i1', localDate: '2026-12-05' });
  });
});
