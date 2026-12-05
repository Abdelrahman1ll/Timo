import { Test } from '@nestjs/testing';
import { user } from '../../../test/support/mocks';
import { UsageTrackingController } from './usage-tracking.controller';
import { UsageTrackingService } from './usage-tracking.service';

describe('UsageTrackingController', () => {
  const service = { ingest: jest.fn(async () => 'ok'), summary: jest.fn(async () => 'ok') };
  let controller: UsageTrackingController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const builder = Test.createTestingModule({
      controllers: [UsageTrackingController],
      providers: [{ provide: UsageTrackingService, useValue: service }],
    });
    controller = (await builder.compile()).get(UsageTrackingController);
  });

  it('ingests a batch', async () => {
    await controller.ingest(user, {} as never);
    expect(service.ingest).toHaveBeenCalledWith('u1', {});
  });

  it('summarises a range', async () => {
    await controller.summary(user, {} as never);
    expect(service.summary).toHaveBeenCalledWith('u1', {});
  });
});
