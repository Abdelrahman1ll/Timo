import { ConflictException, UnauthorizedException } from '@nestjs/common';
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
import { RefreshToken } from './entities/refresh-token.entity';

describe('AuthService', () => {
  const setup = () =>
    build(AuthService, [User, RefreshToken, Device, UserSettings, SyncState], [
      stub(JwtService, { signAsync: jest.fn(async () => 'access') }),
      stub(ConfigService, { get: () => 30 }),
      stub(DevicesService, { register: jest.fn() }),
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
});
