import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { build, stub } from '../../../../test/support/mocks';
import { User } from '../../users/entities/user.entity';
import { RolesGuard } from './roles.guard';

const context = {
  getHandler: () => null,
  getClass: () => null,
  switchToHttp: () => ({ getRequest: () => ({ user: { id: 'u1' } }) }),
} as unknown as ExecutionContext;

describe('RolesGuard', () => {
  const setup = (roles?: string[]) => build(RolesGuard, [User], [stub(Reflector, { getAllAndOverride: () => roles })]);

  it('lets any account through a route without roles', async () => {
    const { subject, repo } = await setup();
    await expect(subject.canActivate(context)).resolves.toBe(true);
    expect(repo(User).existsBy).not.toHaveBeenCalled();
  });

  it('lets a matching account through', async () => {
    const { subject } = await setup(['PARENT']);
    await expect(subject.canActivate(context)).resolves.toBe(true);
  });

  it('refuses the other role', async () => {
    const { subject, repo } = await setup(['PARENT']);
    repo(User).existsBy.mockResolvedValue(false);
    await expect(subject.canActivate(context)).rejects.toThrow(ForbiddenException);
  });
});
