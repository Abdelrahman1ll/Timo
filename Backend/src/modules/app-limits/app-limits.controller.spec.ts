import { Test } from '@nestjs/testing';
import { user } from '../../../test/support/mocks';
import { AppLimitsController } from './app-limits.controller';
import { AppLimitsService } from './app-limits.service';

describe('AppLimitsController', () => {
  const service = { create: jest.fn(async () => 'ok'), grantException: jest.fn(async () => 'ok'), list: jest.fn(async () => 'ok'), remove: jest.fn(async () => 'ok'), update: jest.fn(async () => 'ok') };
  let controller: AppLimitsController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const builder = Test.createTestingModule({
      controllers: [AppLimitsController],
      providers: [{ provide: AppLimitsService, useValue: service }],
    });
    controller = (await builder.compile()).get(AppLimitsController);
  });

  it('lists limits', async () => {
    await controller.list(user);
    expect(service.list).toHaveBeenCalledWith('u1');
  });

  it('creates a limit', async () => {
    await controller.create(user, {} as never);
    expect(service.create).toHaveBeenCalledWith(user, {});
  });

  it('updates a limit', async () => {
    await controller.update(user, 'l1', {});
    expect(service.update).toHaveBeenCalledWith(user, 'l1', {});
  });

  it('removes a limit', async () => {
    await controller.remove(user, 'l1');
    expect(service.remove).toHaveBeenCalledWith(user, 'l1');
  });

  it('grants an exception', async () => {
    await controller.exception(user, 'l1', {} as never);
    expect(service.grantException).toHaveBeenCalledWith(user, 'l1', {});
  });
});
