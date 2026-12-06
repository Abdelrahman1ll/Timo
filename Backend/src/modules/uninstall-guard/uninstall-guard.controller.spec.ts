import { Test } from '@nestjs/testing';
import { user } from '../../../test/support/mocks';
import { UninstallGuardController } from './uninstall-guard.controller';
import { UninstallGuardService } from './uninstall-guard.service';

describe('UninstallGuardController', () => {
  it('checks the password for the signed-in child', async () => {
    const service = { verify: jest.fn(async () => undefined) };
    const module = await Test.createTestingModule({
      controllers: [UninstallGuardController],
      providers: [{ provide: UninstallGuardService, useValue: service }],
    }).compile();
    await module.get(UninstallGuardController).verify(user, { password: 'secret-1' });
    expect(service.verify).toHaveBeenCalledWith('u1', 'secret-1');
  });
});
