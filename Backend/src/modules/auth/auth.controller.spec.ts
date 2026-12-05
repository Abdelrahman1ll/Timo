import { Test } from '@nestjs/testing';
import { user } from '../../../test/support/mocks';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';

describe('AuthController', () => {
  const service = { login: jest.fn(async () => 'ok'), logout: jest.fn(async () => 'ok'), refresh: jest.fn(async () => 'ok'), register: jest.fn(async () => 'ok'), revokeAll: jest.fn(async () => 'ok'), revokeSession: jest.fn(async () => 'ok'), sessions: jest.fn(async () => 'ok') };
  let controller: AuthController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const builder = Test.createTestingModule({
      controllers: [AuthController],
      providers: [{ provide: AuthService, useValue: service }],
    });
    controller = (await builder.compile()).get(AuthController);
  });

  it('registers with the user agent', async () => {
    await controller.register({} as never, 'agent');
    expect(service.register).toHaveBeenCalledWith({}, 'agent');
  });

  it('signs in', async () => {
    await controller.login({} as never, 'agent');
    expect(service.login).toHaveBeenCalledWith({}, 'agent');
  });

  it('refreshes a session', async () => {
    await controller.refresh({ refreshToken: 't' }, 'agent');
    expect(service.refresh).toHaveBeenCalledWith('t', 'agent');
  });

  it('signs out', async () => {
    await controller.logout({ refreshToken: 't' });
    expect(service.logout).toHaveBeenCalledWith('t');
  });

  it('signs out everywhere', async () => {
    await controller.logoutAll(user);
    expect(service.revokeAll).toHaveBeenCalledWith('u1');
  });

  it('lists sessions', async () => {
    await controller.sessions(user);
    expect(service.sessions).toHaveBeenCalledWith('u1', 's1');
  });

  it('revokes one session', async () => {
    await controller.revoke(user, 's2');
    expect(service.revokeSession).toHaveBeenCalledWith('u1', 's2');
  });
});
