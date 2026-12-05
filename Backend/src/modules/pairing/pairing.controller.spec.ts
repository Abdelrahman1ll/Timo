import { Test } from '@nestjs/testing';
import { user } from '../../../test/support/mocks';
import { ROLES } from '../../common/auth';
import { PairingController } from './pairing.controller';
import { PairingService } from './pairing.service';

describe('PairingController', () => {
  const service = { createCode: jest.fn(), pending: jest.fn(), approve: jest.fn(), reject: jest.fn(), request: jest.fn(), status: jest.fn(), cancel: jest.fn() };
  let controller: PairingController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const builder = Test.createTestingModule({
      controllers: [PairingController],
      providers: [{ provide: PairingService, useValue: service }],
    });
    controller = (await builder.compile()).get(PairingController);
  });

  it('keeps the two sides of pairing apart', () => {
    const rolesOf = (method: keyof PairingController) => Reflect.getMetadata(ROLES, PairingController.prototype[method]);
    for (const method of ['createCode', 'pending', 'approve', 'reject'] as const) expect(rolesOf(method)).toEqual(['PARENT']);
    for (const method of ['request', 'status', 'cancel'] as const) expect(rolesOf(method)).toEqual(['CHILD']);
  });

  it('acts as the caller', async () => {
    await controller.createCode(user);
    await controller.pending(user);
    await controller.approve(user, 'r1');
    await controller.reject(user, 'r2');
    await controller.request(user, { code: 'ABCDEFGH' });
    await controller.status(user);
    await controller.cancel(user, 'r3');
    expect(service.createCode).toHaveBeenCalledWith('u1');
    expect(service.pending).toHaveBeenCalledWith('u1');
    expect(service.approve).toHaveBeenCalledWith('u1', 'r1');
    expect(service.reject).toHaveBeenCalledWith('u1', 'r2');
    expect(service.request).toHaveBeenCalledWith(user, 'ABCDEFGH');
    expect(service.status).toHaveBeenCalledWith('u1');
    expect(service.cancel).toHaveBeenCalledWith('u1', 'r3');
  });
});
