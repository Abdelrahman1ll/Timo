import { Test } from '@nestjs/testing';
import { user } from '../../../test/support/mocks';
import { ROLES } from '../../common/auth';
import { MonitoringController } from './monitoring.controller';
import { MonitoringService } from './monitoring.service';

describe('MonitoringController', () => {
  const service = { start: jest.fn(), pending: jest.fn(), accept: jest.fn(), decline: jest.fn(), camera: jest.fn(), read: jest.fn(), signal: jest.fn(), end: jest.fn() };
  let controller: MonitoringController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const builder = Test.createTestingModule({
      controllers: [MonitoringController],
      providers: [{ provide: MonitoringService, useValue: service }],
    });
    controller = (await builder.compile()).get(MonitoringController);
  });

  it('lets only parents ask and only children agree', () => {
    const rolesOf = (method: keyof MonitoringController) => Reflect.getMetadata(ROLES, MonitoringController.prototype[method]);
    for (const method of ['start', 'camera'] as const) expect(rolesOf(method)).toEqual(['PARENT']);
    for (const method of ['pending', 'accept', 'decline'] as const) expect(rolesOf(method)).toEqual(['CHILD']);
    for (const method of ['read', 'signal', 'end'] as const) expect(rolesOf(method)).toBeUndefined();
  });

  it('acts as the caller', async () => {
    await controller.start(user, 'c1', { kind: 'SCREEN' });
    await controller.pending(user);
    await controller.accept(user, 's1');
    await controller.decline(user, 's1');
    await controller.camera(user, 's1', { facing: 'back' });
    await controller.read(user, 's1', 2);
    await controller.signal(user, 's1', { type: 'offer', sdp: 'x' });
    await controller.end(user, 's1');
    expect(service.start).toHaveBeenCalledWith(user, 'c1', { kind: 'SCREEN' });
    expect(service.camera).toHaveBeenCalledWith(user, 's1', 'back');
    expect(service.read).toHaveBeenCalledWith(user, 's1', 2);
    expect(service.end).toHaveBeenCalledWith(user, 's1');
  });
});
