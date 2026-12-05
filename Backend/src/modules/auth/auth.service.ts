import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { hash, verify } from 'argon2';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { DataSource, IsNull, LessThan, MoreThan, Not, Repository } from 'typeorm';
import { found } from '../../common/ownership';
import type { Env } from '../../config/env';
import { databaseErrorCode, UNIQUE_VIOLATION } from '../../database/errors';
import { insertRow } from '../../database/queries';
import { DevicesService } from '../devices/devices.service';
import type { DeviceInfoDto } from '../devices/dto/device-info.dto';
import { Device } from '../devices/entities/device.entity';
import { UserSettings } from '../settings/entities/user-settings.entity';
import { SyncState } from '../sync/entities/sync-state.entity';
import { User } from '../users/entities/user.entity';
import type { LoginDto } from './dto/login.dto';
import type { RegisterDto } from './dto/register.dto';
import { RefreshToken } from './entities/refresh-token.entity';

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
type PublicUser = Pick<User, 'id' | 'email' | 'name' | 'role' | 'createdAt'>;

@Injectable()
export class AuthService {
  /** Verified against when the email is unknown, so timing does not reveal which emails exist. */
  private readonly decoyHash = hash(randomBytes(32).toString('hex'));

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(RefreshToken) private readonly tokens: Repository<RefreshToken>,
    @InjectRepository(Device) private readonly deviceRows: Repository<Device>,
    @InjectDataSource() private readonly database: DataSource,
    private readonly jwt: JwtService,
    private readonly config: ConfigService<Env, true>,
    private readonly devices: DevicesService,
  ) {}

  async register(dto: RegisterDto, userAgent?: string) {
    const passwordHash = await hash(dto.password);
    let user: PublicUser;
    try {
      user = await this.database.transaction(async (manager) => {
        const created = await insertRow(manager.getRepository(User), { email: dto.email, name: dto.name.trim(), role: dto.role, passwordHash });
        await manager.getRepository(UserSettings).insert({ userId: created.id, timezone: dto.timezone ?? 'UTC' });
        await manager.getRepository(SyncState).insert({ userId: created.id });
        return created;
      });
    } catch (error) {
      if (databaseErrorCode(error) === UNIQUE_VIOLATION) {
        throw new ConflictException('An account with this email already exists');
      }
      throw error;
    }
    return this.startSession(user, dto.device, userAgent);
  }

  async login(dto: LoginDto, userAgent?: string) {
    const record = await this.users.findOne({
      where: { email: dto.email },
      select: { id: true, email: true, name: true, role: true, createdAt: true, passwordHash: true },
    });
    const valid = await verify(record?.passwordHash ?? (await this.decoyHash), dto.password);
    if (!record || !valid) throw new UnauthorizedException('Incorrect email or password');
    const { id, email, name, role, createdAt } = record;
    return this.startSession({ id, email, name, role, createdAt }, dto.device, userAgent);
  }

  private async startSession(user: PublicUser, deviceInfo?: DeviceInfoDto, userAgent?: string) {
    const device = deviceInfo ? await this.devices.register(user.id, deviceInfo) : null;
    // A device holds one session: signing in again replaces it.
    if (device) await this.tokens.delete({ userId: user.id, deviceId: device.id });
    const tokens = await this.issueTokens(user.id, randomUUID(), device?.id ?? null, userAgent);
    return { user, deviceId: device?.id ?? null, ...tokens };
  }

  private async issueTokens(userId: string, familyId: string, deviceId: string | null, userAgent?: string) {
    const refreshToken = randomBytes(48).toString('base64url');
    const days = this.config.get('REFRESH_TOKEN_DAYS', { infer: true });
    await this.tokens.insert({
      userId,
      familyId,
      deviceId,
      userAgent: userAgent?.slice(0, 200) ?? null,
      tokenHash: sha256(refreshToken),
      expiresAt: new Date(Date.now() + days * 86_400_000),
    });
    const expiresIn = this.config.get('JWT_ACCESS_TTL', { infer: true });
    const accessToken = await this.jwt.signAsync({ sub: userId, sid: familyId, did: deviceId }, { expiresIn });
    return { accessToken, refreshToken, expiresIn };
  }

  /** Each refresh token works once. Presenting a spent one means it leaked: end the session. */
  async refresh(refreshToken: string, userAgent?: string) {
    const record = await this.tokens.findOneBy({ tokenHash: sha256(refreshToken) });
    if (!record || record.revokedAt || record.expiresAt <= new Date()) {
      throw new UnauthorizedException('Session expired');
    }
    // One conditional statement, so two concurrent refreshes cannot both succeed.
    const claimed = await this.tokens.update({ id: record.id, usedAt: IsNull(), revokedAt: IsNull() }, { usedAt: new Date() });
    if (claimed.affected !== 1) {
      await this.revokeFamily(record.userId, record.familyId);
      throw new UnauthorizedException('Session revoked');
    }
    return this.issueTokens(record.userId, record.familyId, record.deviceId, userAgent);
  }

  async logout(refreshToken: string) {
    const record = await this.tokens.findOneBy({ tokenHash: sha256(refreshToken) });
    if (!record) return;
    await this.revokeFamily(record.userId, record.familyId);
    if (record.deviceId) await this.deviceRows.update({ id: record.deviceId }, { pushToken: null });
  }

  private async revokeFamily(userId: string, familyId: string) {
    await this.tokens.update({ userId, familyId, revokedAt: IsNull() }, { revokedAt: new Date() });
  }

  async sessions(userId: string, currentSessionId: string) {
    const rows = await this.tokens.find({
      where: { userId, revokedAt: IsNull(), usedAt: IsNull(), expiresAt: MoreThan(new Date()) },
      relations: { device: true },
      order: { createdAt: 'DESC' },
    });
    return rows.map((row) => ({
      id: row.familyId,
      current: row.familyId === currentSessionId,
      lastActiveAt: row.createdAt,
      userAgent: row.userAgent,
      device: row.device ? { id: row.device.id, name: row.device.name, platform: row.device.platform } : null,
    }));
  }

  async revokeSession(userId: string, familyId: string) {
    found((await this.tokens.existsBy({ userId, familyId })) || null, 'Session');
    await this.revokeFamily(userId, familyId);
  }

  async revokeAll(userId: string, exceptSessionId?: string) {
    await this.tokens.update(
      { userId, revokedAt: IsNull(), ...(exceptSessionId ? { familyId: Not(exceptSessionId) } : {}) },
      { revokedAt: new Date() },
    );
  }

  @Cron(CronExpression.EVERY_DAY_AT_4AM)
  async pruneExpired() {
    await this.tokens.delete({ expiresAt: LessThan(new Date()) });
  }
}
