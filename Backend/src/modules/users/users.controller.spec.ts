import { Test } from '@nestjs/testing';
import { user } from '../../../test/support/mocks';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';

describe('UsersController', () => {
  const service = { changePassword: jest.fn(async () => 'ok'), delete: jest.fn(async () => 'ok'), get: jest.fn(async () => 'ok'), rename: jest.fn(async () => 'ok') };
  let controller: UsersController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const builder = Test.createTestingModule({
      controllers: [UsersController],
      providers: [{ provide: UsersService, useValue: service }],
    });
    controller = (await builder.compile()).get(UsersController);
  });

  it('reads the signed-in profile', async () => {
    await controller.me(user);
    expect(service.get).toHaveBeenCalledWith('u1');
  });

  it('renames the signed-in user', async () => {
    await controller.update(user, { name: 'Bea' });
    expect(service.rename).toHaveBeenCalledWith('u1', 'Bea');
  });

  it('changes the password', async () => {
    await controller.password(user, { currentPassword: 'old-pass-1', newPassword: 'new-pass-2' });
    expect(service.changePassword).toHaveBeenCalledWith(user, 'old-pass-1', 'new-pass-2');
  });

  it('deletes the account with the password', async () => {
    await controller.remove(user, { password: 'p' });
    expect(service.delete).toHaveBeenCalledWith('u1', 'p', undefined);
    await controller.remove(user, { parentPassword: 'parent-pass' });
    expect(service.delete).toHaveBeenLastCalledWith('u1', undefined, 'parent-pass');
  });
});
