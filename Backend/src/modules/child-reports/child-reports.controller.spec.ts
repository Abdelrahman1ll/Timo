import { Test } from '@nestjs/testing';
import { user } from '../../../test/support/mocks';
import { ROLES } from '../../common/auth';
import { ChildReportsController } from './child-reports.controller';
import { ChildReportsService } from './child-reports.service';

describe('ChildReportsController', () => {
  const service = { dashboard: jest.fn(), report: jest.fn() };
  let controller: ChildReportsController;

  beforeEach(async () => {
    const builder = Test.createTestingModule({
      controllers: [ChildReportsController],
      providers: [{ provide: ChildReportsService, useValue: service }],
    });
    controller = (await builder.compile()).get(ChildReportsController);
  });

  it('is for parents only', () => {
    expect(Reflect.getMetadata(ROLES, ChildReportsController)).toEqual(['PARENT']);
  });

  it('acts as the caller', async () => {
    const range = { from: '2026-12-01', to: '2026-12-07' };
    await controller.dashboard(user);
    await controller.report(user, 'c1', range);
    expect(service.dashboard).toHaveBeenCalledWith('u1');
    expect(service.report).toHaveBeenCalledWith('u1', 'c1', range);
  });
});
