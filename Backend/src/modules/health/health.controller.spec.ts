import { Test } from '@nestjs/testing';
import { user } from '../../../test/support/mocks';
import { HealthController } from './health.controller';
import { HealthService } from './health.service';

describe('HealthController', () => {
  const service = { check: jest.fn(async () => 'ok') };
  let controller: HealthController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const builder = Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: HealthService, useValue: service }],
    });
    controller = (await builder.compile()).get(HealthController);
  });

  it('reports health', async () => {
    await controller.check();
    expect(service.check).toHaveBeenCalledWith();
  });
});
