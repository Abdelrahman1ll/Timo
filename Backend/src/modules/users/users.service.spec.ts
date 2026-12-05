import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { hash } from 'argon2';
import { build, stub, user } from '../../../test/support/mocks';
import { AuthService } from '../auth/auth.service';
import { User } from './entities/user.entity';
import { UsersService } from './users.service';

describe('UsersService', () => {
  const auth = { revokeAll: jest.fn() };
  const setup = () => build(UsersService, [User], [stub(AuthService, auth)]);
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
});
