import { Test } from '@nestjs/testing';
import { user } from '../../../test/support/mocks';
import { SyncController } from './sync.controller';
import { SyncService } from './sync.service';

describe('SyncController', () => {
  const service = { acknowledge: jest.fn(async () => 'ok'), snapshot: jest.fn(async () => 'ok') };
  let controller: SyncController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const builder = Test.createTestingModule({
      controllers: [SyncController],
      providers: [{ provide: SyncService, useValue: service }],
    });
    controller = (await builder.compile()).get(SyncController);
  });

  it('serves a snapshot since a version', async () => {
    await controller.snapshot(user, { since: 3 });
    expect(service.snapshot).toHaveBeenCalledWith('u1', 3);
  });

  it('records what a device applied', async () => {
    await controller.acknowledge(user, { deviceId: 'd1', version: 4 });
    expect(service.acknowledge).toHaveBeenCalledWith('u1', 'd1', 4);
  });
});
