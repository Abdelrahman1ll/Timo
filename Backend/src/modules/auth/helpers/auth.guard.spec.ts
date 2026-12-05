import { UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { build, stub } from '../../../../test/support/mocks';
import { RefreshToken } from '../entities/refresh-token.entity';
import { AuthGuard } from './auth.guard';
import { SessionVerifier } from './session-verifier.service';

const context = (request: object) =>
  ({ getHandler: () => null, getClass: () => null, switchToHttp: () => ({ getRequest: () => request }) }) as unknown as ExecutionContext;

describe('AuthGuard', () => {
  const setup = () =>
    build(AuthGuard, [RefreshToken], [
      SessionVerifier,
      stub(Reflector, { getAllAndOverride: () => false }),
      stub(JwtService, { verifyAsync: jest.fn(async () => ({ sub: 'u1', sid: 's1', did: 'd1' })) }),
    ]);

  it('needs a bearer token', async () => {
    const { subject } = await setup();
    await expect(subject.canActivate(context({ headers: {} }))).rejects.toThrow(UnauthorizedException);
  });

  it('refuses a token whose session has ended', async () => {
    const { subject, repo } = await setup();
    repo(RefreshToken).existsBy.mockResolvedValue(false);
    await expect(subject.canActivate(context({ headers: { authorization: 'Bearer x' } }))).rejects.toThrow('Session ended');
  });

  it('puts the caller on the request', async () => {
    const { subject } = await setup();
    const request: { headers: object; user?: unknown } = { headers: { authorization: 'Bearer x' } };
    await expect(subject.canActivate(context(request))).resolves.toBe(true);
    expect(request.user).toEqual({ id: 'u1', sessionId: 's1', deviceId: 'd1' });
  });
});
