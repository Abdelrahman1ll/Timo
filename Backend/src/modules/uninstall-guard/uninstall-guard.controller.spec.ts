import { Test } from '@nestjs/testing';
import { user } from '../../../test/support/mocks';
import { UninstallGuardController } from './uninstall-guard.controller';
import { UninstallGuardService } from './uninstall-guard.service';

describe('UninstallGuardController', () => {
  it('issues a removal grant for the requested child after password verification', async () => {
    const service = { authorizeRemoval: jest.fn(async () => ({ expiresAt: new Date() })) };
    const module = await Test.createTestingModule({
      controllers: [UninstallGuardController],
      providers: [{ provide: UninstallGuardService, useValue: service }],
    }).compile();
    await module.get(UninstallGuardController).authorizeRemoval(user, 'c1', { password: 'secret-1' });
    expect(service.authorizeRemoval).toHaveBeenCalledWith('u1', 'c1', 'secret-1');
  });

  it('checks the parent password for the signed-in child', async () => {
    const service = { verifyForChild: jest.fn(async () => undefined) };
    const module = await Test.createTestingModule({
      controllers: [UninstallGuardController],
      providers: [{ provide: UninstallGuardService, useValue: service }],
    }).compile();
    await module.get(UninstallGuardController).verify({ ...user, id: 'c1' }, { password: 'secret-1' });
    expect(service.verifyForChild).toHaveBeenCalledWith('c1', 'secret-1', undefined);
    await module.get(UninstallGuardController).verify({ ...user, id: 'c1' }, { password: 'secret-1', action: 'PERMISSIONS' });
    expect(service.verifyForChild).toHaveBeenLastCalledWith('c1', 'secret-1', 'PERMISSIONS');
  });

  it('consumes the grant for the currently authenticated child device', async () => {
    const service = { consumeRemovalAuthorization: jest.fn(async () => ({ expiresAt: new Date() })) };
    const module = await Test.createTestingModule({
      controllers: [UninstallGuardController],
      providers: [{ provide: UninstallGuardService, useValue: service }],
    }).compile();
    await module.get(UninstallGuardController).consume({ ...user, id: 'c1' }, { token: 'ab'.repeat(32) });
    expect(service.consumeRemovalAuthorization).toHaveBeenCalledWith(
      { ...user, id: 'c1' },
      'ab'.repeat(32),
    );
  });
});
