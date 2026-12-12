import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { hash } from 'argon2';
import { build, stub, user } from '../../../test/support/mocks';
import { AuthService } from '../auth/auth.service';
import { DevicesService } from '../devices/devices.service';
import { User } from './entities/user.entity';
import { UsersService } from './users.service';

describe('UsersService', () => {
  const auth = { revokeAll: jest.fn() };
  const devices = { approveChildAction: jest.fn(async () => false) };
  const setup = () => build(UsersService, [User], [stub(AuthService, auth), stub(DevicesService, devices)]);
  beforeEach(() => jest.clearAllMocks());

  it('answers 404 for a missing user', async () => {
    const { subject } = await setup();
    await expect(subject.get('u1')).rejects.toThrow(NotFoundException);
  });

  it('refuses a password change with the wrong current password', async () => {
    const { subject, repo } = await setup();
    repo(User).findOne.mockResolvedValue({ id: 'u1', passwordHash: await hash('right-pass') });
    await expect(subject.changePassword(user, 'wrong-pass', 'new-pass-1')).rejects.toThrow(ForbiddenException);
    expect(repo(User).update).not.toHaveBeenCalled();
  });

  it('keeps only the current session after a password change', async () => {
    const { subject, repo } = await setup();
    repo(User).findOne.mockResolvedValue({ id: 'u1', passwordHash: await hash('right-pass') });
    await subject.changePassword(user, 'right-pass', 'new-pass-1');
    expect(auth.revokeAll).toHaveBeenCalledWith('u1', 's1');
  });

  it('deletes an unsupervised account with its own password only', async () => {
    const { subject, repo } = await setup();
    repo(User).findOne.mockResolvedValue({ id: 'u1', passwordHash: await hash('right-pass') });
    await expect(subject.delete('u1')).rejects.toThrow(ForbiddenException);
    await subject.delete('u1', 'right-pass');
    expect(repo(User).delete).toHaveBeenCalledWith({ id: 'u1' });
  });

  it('keeps a supervised child’s account unless the parent password allows it', async () => {
    const { subject, repo } = await setup();
    devices.approveChildAction.mockRejectedValueOnce(new ForbiddenException());
    await expect(subject.delete('c1', 'child-pass')).rejects.toThrow(ForbiddenException);
    expect(repo(User).delete).not.toHaveBeenCalled();
    devices.approveChildAction.mockResolvedValueOnce(true);
    await subject.delete('c1', undefined, 'parent-pass');
    expect(devices.approveChildAction).toHaveBeenLastCalledWith('c1', 'DELETE_ACCOUNT', 'parent-pass');
    expect(repo(User).delete).toHaveBeenCalledWith({ id: 'c1' });
  });
});
