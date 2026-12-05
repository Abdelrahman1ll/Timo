import { Test } from '@nestjs/testing';
import { user } from '../../../test/support/mocks';
import { AnalyticsController } from './analytics.controller';
import { AnalyticsService } from './analytics.service';

describe('AnalyticsController', () => {
  const service = { dashboard: jest.fn(async () => 'ok'), report: jest.fn(async () => 'ok') };
  let controller: AnalyticsController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const builder = Test.createTestingModule({
      controllers: [AnalyticsController],
      providers: [{ provide: AnalyticsService, useValue: service }],
    });
    controller = (await builder.compile()).get(AnalyticsController);
  });

  it('serves the dashboard', async () => {
    await controller.dashboard(user, { date: 'a' });
    expect(service.dashboard).toHaveBeenCalledWith('u1', 'a');
  });

  it('serves a report', async () => {
    await controller.report(user, { from: 'a', to: 'b' });
    expect(service.report).toHaveBeenCalledWith('u1', 'a', 'b');
  });
});
