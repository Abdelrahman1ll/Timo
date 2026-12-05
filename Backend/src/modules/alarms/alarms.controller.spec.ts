import { Test } from '@nestjs/testing';
import { user } from '../../../test/support/mocks';
import { ROLES } from '../../common/auth';
import { AlarmsController } from './alarms.controller';
import { AlarmsService } from './alarms.service';

describe('AlarmsController', () => {
  const service = { list: jest.fn(), create: jest.fn(), resend: jest.fn(), remove: jest.fn(), received: jest.fn() };
  let controller: AlarmsController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const builder = Test.createTestingModule({
      controllers: [AlarmsController],
      providers: [{ provide: AlarmsService, useValue: service }],
    });
    controller = (await builder.compile()).get(AlarmsController);
  });

  it('lets only parents ring and only children confirm', () => {
    const rolesOf = (method: keyof AlarmsController) => Reflect.getMetadata(ROLES, AlarmsController.prototype[method]);
    for (const method of ['list', 'create', 'resend', 'remove'] as const) expect(rolesOf(method)).toEqual(['PARENT']);
    expect(rolesOf('received')).toEqual(['CHILD']);
  });

  it('acts as the caller', async () => {
    await controller.list(user, 'c1');
    await controller.create(user, 'c1', { title: 'x' });
    await controller.resend(user, 'c1', 'a1');
    await controller.remove(user, 'c1', 'a1');
    await controller.received(user, 'a1', { send: 0 });
    expect(service.list).toHaveBeenCalledWith('u1', 'c1');
    expect(service.create).toHaveBeenCalledWith('u1', 'c1', { title: 'x' });
    expect(service.resend).toHaveBeenCalledWith('u1', 'c1', 'a1');
    expect(service.remove).toHaveBeenCalledWith('u1', 'c1', 'a1');
    expect(service.received).toHaveBeenCalledWith(user, 'a1', 0);
  });
});
