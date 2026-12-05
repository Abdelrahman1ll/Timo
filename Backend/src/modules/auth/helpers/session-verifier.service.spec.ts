import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { build, stub } from '../../../../test/support/mocks';
import { RefreshToken } from '../entities/refresh-token.entity';
import { SessionVerifier } from './session-verifier.service';

describe('SessionVerifier', () => {
  const verifyAsync = jest.fn(async () => ({ sub: 'u1', sid: 's1', did: 'd1' }));
  const setup = () => build(SessionVerifier, [RefreshToken], [stub(JwtService, { verifyAsync })]);

  it('names the owner of a token with an open session', async () => {
    const { subject } = await setup();
    await expect(subject.verify('x')).resolves.toEqual({ id: 'u1', sessionId: 's1', deviceId: 'd1' });
  });

  it('refuses a bad token and an ended session', async () => {
    const { subject, repo } = await setup();
    repo(RefreshToken).existsBy.mockResolvedValue(false);
    await expect(subject.verify('x')).rejects.toThrow('Session ended');
    verifyAsync.mockRejectedValueOnce(new Error('expired'));
    await expect(subject.verify('x')).rejects.toThrow(UnauthorizedException);
  });

  it('lists the sessions still open', async () => {
    const { subject, repo } = await setup();
    repo(RefreshToken).find.mockResolvedValue([{ familyId: 's1' }]);
    await expect(subject.live('u1', ['s1', 's2'])).resolves.toEqual(new Set(['s1']));
  });
});
