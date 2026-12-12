import { BadRequestException, ConflictException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { QueryFailedError } from 'typeorm';
import { build, stub } from '../../../test/support/mocks';
import { DevicesService } from '../devices/devices.service';
import { Device } from '../devices/entities/device.entity';
import { UserSettings } from '../settings/entities/user-settings.entity';
import { SyncState } from '../sync/entities/sync-state.entity';
import { User } from '../users/entities/user.entity';
import { AuthService } from './auth.service';
import { createHash } from 'node:crypto';
import { PasswordReset } from './entities/password-reset.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { MailerService } from './helpers/mailer.service';

describe('AuthService', () => {
  const devices = {
    register: jest.fn(),
    refuseOtherAccount: jest.fn(async () => undefined),
    tellParentOfChild: jest.fn(async () => undefined),
    approveChildAction: jest.fn(async () => false),
  };
  beforeEach(() => jest.clearAllMocks());
  const setup = () =>
    build(AuthService, [User, RefreshToken, Device, UserSettings, SyncState, PasswordReset], [
      stub(JwtService, { signAsync: jest.fn(async () => 'access') }),
      stub(ConfigService, { get: () => 30 }),
      stub(DevicesService, devices),
      stub(MailerService, { sendResetCode: jest.fn(async () => undefined) }),
    ]);

  it('answers 409 when the email is taken', async () => {
    const { subject, repo } = await setup();
    repo(User).insert.mockRejectedValue(new QueryFailedError('insert', [], Object.assign(new Error(), { code: 'ER_DUP_ENTRY' })));
    await expect(subject.register({ email: 'a@b.c', password: 'password-1', name: 'A' })).rejects.toThrow(ConflictException);
  });

  it('refuses an unknown email', async () => {
    const { subject } = await setup();
    await expect(subject.login({ email: 'a@b.c', password: 'password-1' })).rejects.toThrow(UnauthorizedException);
  });

  it('ends the whole session when a spent refresh token comes back', async () => {
    const { subject, repo } = await setup();
    repo(RefreshToken).findOneBy.mockResolvedValue({ id: 't', userId: 'u1', familyId: 'f', expiresAt: new Date(Date.now() + 60_000) });
    repo(RefreshToken).update.mockResolvedValueOnce({ affected: 0 });
    await expect(subject.refresh('spent')).rejects.toThrow('Session revoked');
    expect(repo(RefreshToken).update).toHaveBeenLastCalledWith(
      expect.objectContaining({ userId: 'u1', familyId: 'f' }),
      { revokedAt: expect.any(Date) },
    );
    expect(repo(RefreshToken).insert).not.toHaveBeenCalled();
  });

  describe('parent alerts', () => {
    it('tells the parent when a child signs out', async () => {
      const { subject, repo } = await setup();
      repo(RefreshToken).findOneBy.mockResolvedValue({ userId: 'c1', familyId: 'f', deviceId: 'd1', revokedAt: null, expiresAt: new Date(Date.now() + 60_000) });
      await subject.logout('token');
      expect(devices.tellParentOfChild).toHaveBeenCalledWith('c1', 'loggedOut', 'CHILD_LOGGED_OUT');
    });

    it('keeps a supervised child signed in when the parent password is refused', async () => {
      const { subject, repo } = await setup();
      repo(RefreshToken).findOneBy.mockResolvedValue({ userId: 'c1', familyId: 'f', deviceId: 'd1', revokedAt: null, expiresAt: new Date(Date.now() + 60_000) });
      devices.approveChildAction.mockRejectedValueOnce(new ForbiddenException());
      await expect(subject.logout('token')).rejects.toThrow(ForbiddenException);
      expect(devices.approveChildAction).toHaveBeenCalledWith('c1', 'SIGN_OUT', undefined);
      expect(repo(RefreshToken).update).not.toHaveBeenCalled();
    });

    it('signs a supervised child out with the parent password, with one alert', async () => {
      const { subject, repo } = await setup();
      repo(RefreshToken).findOneBy.mockResolvedValue({ userId: 'c1', familyId: 'f', deviceId: 'd1', revokedAt: null, expiresAt: new Date(Date.now() + 60_000) });
      devices.approveChildAction.mockResolvedValueOnce(true);
      await subject.logout('token', 'parent-pass');
      expect(repo(RefreshToken).update).toHaveBeenCalled();
      expect(devices.tellParentOfChild).not.toHaveBeenCalled();
    });

    it('asks for the parent password before ending every session', async () => {
      const { subject, repo } = await setup();
      devices.approveChildAction.mockRejectedValueOnce(new ForbiddenException());
      await expect(subject.endAllSessions('c1')).rejects.toThrow(ForbiddenException);
      expect(repo(RefreshToken).update).not.toHaveBeenCalled();
    });

    it('does not repeat the alert for a session that was already ended', async () => {
      const { subject, repo } = await setup();
      repo(RefreshToken).findOneBy.mockResolvedValue({ userId: 'c1', familyId: 'f', deviceId: 'd1', revokedAt: new Date(), expiresAt: new Date(Date.now() + 60_000) });
      await subject.logout('token');
      expect(devices.tellParentOfChild).not.toHaveBeenCalled();
      expect(devices.approveChildAction).not.toHaveBeenCalled();
    });

    it('refuses a new account on a phone linked to a child before creating anything', async () => {
      const { subject, repo } = await setup();
      devices.refuseOtherAccount.mockRejectedValueOnce(new ForbiddenException());
      await expect(
        subject.register({ email: 'a@b.c', password: 'password-1', name: 'A', device: { installationId: 'install-1', name: 'P', platform: 'ANDROID' } }),
      ).rejects.toThrow(ForbiddenException);
      expect(repo(User).insert).not.toHaveBeenCalled();
    });

    it('tells the parent when a session runs out', async () => {
      const { subject, repo } = await setup();
      repo(RefreshToken).find.mockResolvedValue([{ userId: 'c1' }, { userId: 'c1' }]);
      await subject.pruneExpired();
      expect(devices.tellParentOfChild).toHaveBeenCalledTimes(1);
      expect(devices.tellParentOfChild).toHaveBeenCalledWith('c1', 'sessionExpired', 'CHILD_SESSION_EXPIRED');
    });
  });

  describe('password reset', () => {
    const hashed = (code: string) => createHash('sha256').update(`u1:${code}`).digest('hex');
    const pending = (patch = {}) => ({ id: 'r1', userId: 'u1', codeHash: hashed('123456'), expiresAt: new Date(Date.now() + 60_000), attempts: 0, ...patch });

    it('emails a code to a registered address and stores only its hash', async () => {
      const { subject, repo } = await setup();
      repo(User).findOne.mockResolvedValue({ id: 'u1', name: 'Sara', email: 'a@b.c' });
      repo(PasswordReset).existsBy.mockResolvedValue(false);
      await subject.forgotPassword('a@b.c');
      const stored = repo(PasswordReset).insert.mock.calls[0][0];
      expect(stored.codeHash).toMatch(/^[0-9a-f]{64}$/);
      expect(stored.expiresAt.getTime()).toBeGreaterThan(Date.now());
    });

    it('answers the same for an unknown address and sends nothing', async () => {
      const { subject, repo } = await setup();
      await expect(subject.forgotPassword('nobody@b.c')).resolves.toBeUndefined();
      expect(repo(PasswordReset).insert).not.toHaveBeenCalled();
    });

    it('does not send a second code within a minute', async () => {
      const { subject, repo } = await setup();
      repo(User).findOne.mockResolvedValue({ id: 'u1', name: 'Sara', email: 'a@b.c' });
      repo(PasswordReset).existsBy.mockResolvedValue(true);
      await subject.forgotPassword('a@b.c');
      expect(repo(PasswordReset).insert).not.toHaveBeenCalled();
    });

    it('sets the new password, spends the code and signs the user out everywhere', async () => {
      const { subject, repo } = await setup();
      repo(User).findOne.mockResolvedValue({ id: 'u1' });
      repo(PasswordReset).findOneBy.mockResolvedValue(pending());
      await subject.resetPassword('a@b.c', '123456', 'new-password-1');
      expect(repo(User).update).toHaveBeenCalledWith({ id: 'u1' }, { passwordHash: expect.stringMatching(/^\$argon2/) });
      expect(repo(PasswordReset).update).toHaveBeenLastCalledWith({ id: 'r1', usedAt: expect.anything() }, { usedAt: expect.any(Date) });
      expect(repo(RefreshToken).update).toHaveBeenCalledWith(expect.objectContaining({ userId: 'u1' }), { revokedAt: expect.any(Date) });
    });

    it('refuses a wrong code without touching the password', async () => {
      const { subject, repo } = await setup();
      repo(User).findOne.mockResolvedValue({ id: 'u1' });
      repo(PasswordReset).findOneBy.mockResolvedValue(pending());
      await expect(subject.resetPassword('a@b.c', '000000', 'new-password-1')).rejects.toThrow(BadRequestException);
      expect(repo(User).update).not.toHaveBeenCalled();
    });

    it('refuses an expired code and one that was guessed at too often', async () => {
      const { subject, repo } = await setup();
      repo(User).findOne.mockResolvedValue({ id: 'u1' });
      repo(PasswordReset).findOneBy.mockResolvedValue(pending({ expiresAt: new Date(Date.now() - 1) }));
      await expect(subject.resetPassword('a@b.c', '123456', 'new-password-1')).rejects.toThrow(BadRequestException);
      repo(PasswordReset).findOneBy.mockResolvedValue(pending());
      repo(PasswordReset).update.mockResolvedValueOnce({ affected: 0 });
      await expect(subject.resetPassword('a@b.c', '123456', 'new-password-1')).rejects.toThrow(BadRequestException);
      expect(repo(User).update).not.toHaveBeenCalled();
    });

    it('refuses when the email has no pending code', async () => {
      const { subject, repo } = await setup();
      repo(User).findOne.mockResolvedValue({ id: 'u1' });
      await expect(subject.resetPassword('a@b.c', '123456', 'new-password-1')).rejects.toThrow(BadRequestException);
    });
  });
});
