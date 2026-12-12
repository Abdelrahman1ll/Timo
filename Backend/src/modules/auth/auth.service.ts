import { BadRequestException, ConflictException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { hash, verify } from 'argon2';
import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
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
import { PasswordReset } from './entities/password-reset.entity';
import { RefreshToken } from './entities/refresh-token.entity';
import { MailerService, RESET_MINUTES } from './helpers/mailer.service';

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');
/** Wrong guesses allowed before a reset code stops working: a code has only a million values. */
const RESET_ATTEMPTS = 5;
/** A new code is not sent again within this time. */
const RESET_RESEND_MS = 60_000;
const sameHash = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));
type PublicUser = Pick<User, 'id' | 'email' | 'name' | 'role' | 'createdAt'>;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  /** Verified against when the email is unknown, so timing does not reveal which emails exist. */
  private readonly decoyHash = hash(randomBytes(32).toString('hex'));

  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(RefreshToken) private readonly tokens: Repository<RefreshToken>,
    @InjectRepository(Device) private readonly deviceRows: Repository<Device>,
    @InjectRepository(PasswordReset) private readonly resets: Repository<PasswordReset>,
    @InjectDataSource() private readonly database: DataSource,
    private readonly jwt: JwtService,
    private readonly config: ConfigService<Env, true>,
    private readonly devices: DevicesService,
    private readonly mailer: MailerService,
  ) {}

  async register(dto: RegisterDto, userAgent?: string) {
    // A phone linked to a child cannot be used to open another account.
    await this.devices.refuseOtherAccount(dto.device);
    const passwordHash = await hash(dto.password);
    let user: PublicUser;
    try {
      user = await this.database.transaction(async (manager) => {
        const created = await insertRow(manager.getRepository(User), { email: dto.email, name: dto.name.trim(), role: dto.role, passwordHash });
        await manager.getRepository(UserSettings).insert({ userId: created.id, timezone: dto.timezone ?? 'UTC', theme: 'light' });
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
    await this.devices.refuseOtherAccount(dto.device, id);
    if (dto.device) void this.devices.tellParentOfChild(id, 'signedIn', 'CHILD_SIGNED_IN').catch(this.logFailure);
    return this.startSession({ id, email, name, role, createdAt }, dto.device, userAgent);
  }

  async issueMaintenanceSession(user: PublicUser) {
    const tokens = await this.issueTokens(user.id, randomUUID(), null, 'Timo Admin Maintenance');
    return { user, deviceId: null, ...tokens };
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

  /**
   * A supervised child's phone stays signed in unless their parent's password comes with the request;
   * the parent hears of every try. An ended session has nothing left to protect.
   */
  async logout(refreshToken: string, parentPassword?: string) {
    const record = await this.tokens.findOneBy({ tokenHash: sha256(refreshToken) });
    if (!record) return;
    const live = !record.revokedAt && record.expiresAt > new Date();
    const supervised = live && record.deviceId ? await this.devices.approveChildAction(record.userId, 'SIGN_OUT', parentPassword) : false;
    await this.revokeFamily(record.userId, record.familyId);
    if (record.deviceId) await this.deviceRows.update({ id: record.deviceId }, { pushToken: null });
    // A supervised child's parent was just told that their password allowed it.
    if (!record.revokedAt && !supervised) await this.tellParentOfSignOut(record.userId);
  }

  private readonly logFailure = (error: Error) => this.logger.error(`Could not tell the parent: ${error.message}`);

  /** A child leaving their account is something the parent hears about at once. */
  private tellParentOfSignOut(userId: string) {
    return this.devices.tellParentOfChild(userId, 'loggedOut', 'CHILD_LOGGED_OUT').catch(this.logFailure);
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

  async revokeSession(userId: string, familyId: string, parentPassword?: string) {
    found((await this.tokens.existsBy({ userId, familyId })) || null, 'Session');
    const supervised = await this.devices.approveChildAction(userId, 'END_SESSIONS', parentPassword);
    await this.revokeFamily(userId, familyId);
    if (!supervised) await this.tellParentOfSignOut(userId);
  }

  /** Signing out everywhere at the user's own request: a supervised child needs their parent's password. */
  async endAllSessions(userId: string, parentPassword?: string) {
    await this.devices.approveChildAction(userId, 'END_SESSIONS', parentPassword);
    await this.revokeAll(userId);
  }

  async revokeAll(userId: string, exceptSessionId?: string) {
    await this.tokens.update(
      { userId, revokedAt: IsNull(), ...(exceptSessionId ? { familyId: Not(exceptSessionId) } : {}) },
      { revokedAt: new Date() },
    );
    await this.tellParentOfSignOut(userId);
  }

  /**
   * Emails a code to the account's owner. Answers the same whether or not the email is registered,
   * so this cannot be used to find out who has an account.
   */
  async forgotPassword(email: string) {
    const user = await this.users.findOne({ where: { email }, select: { id: true, name: true, email: true } });
    if (!user) return;
    const recent = await this.resets.existsBy({ userId: user.id, createdAt: MoreThan(new Date(Date.now() - RESET_RESEND_MS)) });
    if (recent) return;
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await this.resets.delete({ userId: user.id });
    await this.resets.insert({
      userId: user.id,
      codeHash: this.resetHash(user.id, code),
      expiresAt: new Date(Date.now() + RESET_MINUTES * 60_000),
    });
    // Not awaited: the answer must not take longer for a registered email.
    void this.mailer.sendResetCode(user.email, user.name, code).catch((error: Error) => {
      this.logger.error(`Could not send a reset code: ${error.message}`);
    });
  }

  async resetPassword(email: string, code: string, password: string) {
    const invalid = new BadRequestException('The code is wrong or has expired');
    const user = await this.users.findOne({ where: { email }, select: { id: true } });
    const reset = user && (await this.resets.findOneBy({ userId: user.id, usedAt: IsNull() }));
    if (!user || !reset || reset.expiresAt <= new Date()) throw invalid;
    // Counted before comparing, in one statement, so parallel guesses cannot all slip through.
    const counted = await this.resets.update(
      { id: reset.id, usedAt: IsNull(), attempts: LessThan(RESET_ATTEMPTS) },
      { attempts: () => 'attempts + 1' },
    );
    if (counted.affected !== 1 || !sameHash(reset.codeHash, this.resetHash(user.id, code))) throw invalid;
    const spent = await this.resets.update({ id: reset.id, usedAt: IsNull() }, { usedAt: new Date() });
    if (spent.affected !== 1) throw invalid;
    await this.users.update({ id: user.id }, { passwordHash: await hash(password) });
    // Whoever knew the old password, or held a stolen session, is signed out everywhere.
    await this.revokeAll(user.id);
  }

  private resetHash(userId: string, code: string) {
    return sha256(`${userId}:${code}`);
  }

  @Cron(CronExpression.EVERY_DAY_AT_4AM)
  async pruneExpired() {
    // A session that simply ran out (months without opening the app) signs the child out too.
    const ended = await this.tokens.find({
      where: { expiresAt: LessThan(new Date()), usedAt: IsNull(), revokedAt: IsNull(), deviceId: Not(IsNull()) },
      select: { userId: true },
    });
    for (const userId of new Set(ended.map((row) => row.userId))) {
      await this.devices.tellParentOfChild(userId, 'sessionExpired', 'CHILD_SESSION_EXPIRED').catch(this.logFailure);
    }
    await this.tokens.delete({ expiresAt: LessThan(new Date()) });
    await this.resets.delete({ expiresAt: LessThan(new Date()) });
  }
}
