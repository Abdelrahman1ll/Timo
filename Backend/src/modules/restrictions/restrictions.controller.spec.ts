import { Test } from '@nestjs/testing';
import { user } from '../../../test/support/mocks';
import { ROLES } from '../../common/auth';
import { RestrictionsController } from './restrictions.controller';
import { RestrictionsService } from './restrictions.service';

describe('RestrictionsController', () => {
  const service = { reconnectDevice: jest.fn(), reportApps: jest.fn(), overview: jest.fn(), setRule: jest.fn(), removeRule: jest.fn() };
  let controller: RestrictionsController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const builder = Test.createTestingModule({
      controllers: [RestrictionsController],
      providers: [{ provide: RestrictionsService, useValue: service }],
    });
    controller = (await builder.compile()).get(RestrictionsController);
  });

  it('lets only parents set rules and only children report apps', () => {
    const rolesOf = (method: keyof RestrictionsController) => Reflect.getMetadata(ROLES, RestrictionsController.prototype[method]);
    for (const method of ['overview', 'setRule', 'removeRule'] as const) expect(rolesOf(method)).toEqual(['PARENT']);
    for (const method of ['reportApps', 'reconnectDevice'] as const) expect(rolesOf(method)).toEqual(['CHILD']);
  });

  it('acts as the caller', async () => {
    await controller.reconnectDevice(user);
    await controller.reportApps(user, { apps: [] });
    await controller.overview(user, 'c1');
    await controller.setRule(user, 'c1', { appIdentifier: '*', blocked: true });
    await controller.removeRule(user, 'c1', 'r1');
    expect(service.reconnectDevice).toHaveBeenCalledWith(user);
    expect(service.reportApps).toHaveBeenCalledWith(user, { apps: [] });
    expect(service.overview).toHaveBeenCalledWith('u1', 'c1');
    expect(service.setRule).toHaveBeenCalledWith('u1', 'c1', { appIdentifier: '*', blocked: true });
    expect(service.removeRule).toHaveBeenCalledWith('u1', 'c1', 'r1');
  });
});
