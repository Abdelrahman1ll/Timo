import { ForbiddenException, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { hash, verify } from 'argon2';
import { DataSource, ILike, Not, Repository } from 'typeorm';
import { Role } from '../../common/auth';
import type { Env } from '../../config/env';
import { insertRow } from '../../database/queries';
import { AppLimit } from '../app-limits/entities/app-limit.entity';
import { Application } from '../applications/entities/application.entity';
import { AuthService } from '../auth/auth.service';
import { Device } from '../devices/entities/device.entity';
import { FocusSession } from '../focus/entities/focus-session.entity';
import { UserSettings } from '../settings/entities/user-settings.entity';
import { SyncState } from '../sync/entities/sync-state.entity';
import { Task } from '../tasks/entities/task.entity';
import { UsageRecord } from '../usage-tracking/entities/usage-record.entity';
import { NotificationsService } from '../notifications/notifications.service';
import type { MessageUserDto } from './dto/message-user.dto';
import { User } from '../users/entities/user.entity';

@Injectable()
export class AdminService implements OnModuleInit {
  private readonly log = new Logger(AdminService.name);

  constructor(
    private readonly config: ConfigService<Env, true>,
    private readonly auth: AuthService,
    @InjectDataSource() private readonly database: DataSource,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Device) private readonly devices: Repository<Device>,
    @InjectRepository(Task) private readonly tasks: Repository<Task>,
    @InjectRepository(FocusSession) private readonly focus: Repository<FocusSession>,
    @InjectRepository(UsageRecord) private readonly usage: Repository<UsageRecord>,
    @InjectRepository(Application) private readonly apps: Repository<Application>,
    @InjectRepository(AppLimit) private readonly limits: Repository<AppLimit>,
    private readonly notifications: NotificationsService,
  ) {}

  async onModuleInit() {
    const email = this.config.get('ADMIN_EMAIL', { infer: true }).toLowerCase();
    const password = this.config.get('ADMIN_PASSWORD', { infer: true });
    const name = this.config.get('ADMIN_NAME', { infer: true });
    if (!email || !password) {
      this.log.warn('ADMIN_EMAIL or ADMIN_PASSWORD is not set: no admin account was seeded');
      return;
    }
    try {
      await this.seedAdmin(email, password, name);
    } catch (error) {
      // Usually the AdminRole migration has not run (DB_MIGRATIONS_RUN=false), so 'ADMIN' is not a valid role yet.
      this.log.error(`Admin seed failed: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * The env is the source of truth for the admin account: an existing row with the same email
   * (registered earlier, or seeded with an older ADMIN_PASSWORD) is made admin and gets the env password.
   */
  async seedAdmin(email: string, password: string, name: string) {
    const existing = await this.users.findOne({
      where: { email },
      select: { id: true, email: true, name: true, role: true, createdAt: true, passwordHash: true },
    });
    if (existing) {
      const samePassword = !!existing.passwordHash && (await verify(existing.passwordHash, password).catch(() => false));
      const changes: Partial<User> = {};
      if (existing.role !== Role.ADMIN) changes.role = Role.ADMIN;
      if (!samePassword) changes.passwordHash = await hash(password);
      if (Object.keys(changes).length) {
        await this.users.update({ id: existing.id }, changes);
        this.log.log(`Updated admin account ${email} from env (${Object.keys(changes).join(', ')})`);
      }
      const { passwordHash: _hash, ...user } = existing;
      return { ...user, role: Role.ADMIN };
    }
    const passwordHash = await hash(password);
    const created = await this.database.transaction(async (manager) => {
      const user = await insertRow(manager.getRepository(User), { email, name, role: Role.ADMIN, passwordHash });
      await manager.getRepository(UserSettings).insert({ userId: user.id, timezone: 'UTC', theme: 'light' });
      await manager.getRepository(SyncState).insert({ userId: user.id });
      return user;
    });
    this.log.log(`Seeded default admin account: ${email}`);
    return created;
  }

  async overview(search?: string) {
    const q = search?.trim();
    const where = q
      ? [
          { role: Not(Role.ADMIN), email: ILike(`%${q}%`) },
          { role: Not(Role.ADMIN), name: ILike(`%${q}%`) },
        ]
      : { role: Not(Role.ADMIN) };

    const [customers, allDevices, allTasks, allFocus, allUsage] = await Promise.all([
      this.users.find({ where, order: { createdAt: 'DESC' }, take: 100 }),
      this.devices.find(),
      this.tasks.find({ select: { id: true, userId: true } }),
      this.focus.find({ select: { id: true, userId: true, actualSeconds: true } }),
      this.usage.find({ select: { id: true, userId: true, durationSec: true } }),
    ]);

    const devicesByUser = new Map<string, Device[]>();
    for (const d of allDevices) {
      const list = devicesByUser.get(d.userId) ?? [];
      list.push(d);
      devicesByUser.set(d.userId, list);
    }
    const tasksByUser = new Map<string, number>();
    for (const t of allTasks) tasksByUser.set(t.userId, (tasksByUser.get(t.userId) ?? 0) + 1);

    const focusByUser = new Map<string, number>();
    for (const f of allFocus) focusByUser.set(f.userId, (focusByUser.get(f.userId) ?? 0) + f.actualSeconds);

    const usageByUser = new Map<string, number>();
    for (const u of allUsage) usageByUser.set(u.userId, (usageByUser.get(u.userId) ?? 0) + u.durationSec);

    const todayStart = new Date();
    todayStart.setUTCHours(0, 0, 0, 0);

    return {
      totals: {
        users: customers.length,
        parents: customers.filter((c) => c.role === Role.PARENT).length,
        children: customers.filter((c) => c.role === Role.CHILD).length,
        devices: allDevices.length,
        activeToday: allDevices.filter((d) => d.lastSeenAt >= todayStart).length,
        tasks: allTasks.length,
        focusMinutes: Math.round(allFocus.reduce((s, f) => s + f.actualSeconds, 0) / 60),
        screenMinutes: Math.round(allUsage.reduce((s, u) => s + u.durationSec, 0) / 60),
      },
      users: customers.map((u) => {
        const devs = devicesByUser.get(u.id) ?? [];
        const latestSync = devs.reduce<Date | null>((acc, d) => (!acc || (d.lastSyncAt && d.lastSyncAt > acc) ? d.lastSyncAt : acc), null);
        return {
          id: u.id,
          name: u.name,
          email: u.email,
          role: u.role,
          createdAt: u.createdAt,
          devicesCount: devs.length,
          lastSyncAt: latestSync,
          tasksCount: tasksByUser.get(u.id) ?? 0,
          focusMinutes: Math.round((focusByUser.get(u.id) ?? 0) / 60),
          screenMinutes: Math.round((usageByUser.get(u.id) ?? 0) / 60),
        };
      }),
    };
  }

  async userDetail(userId: string) {
    const user = await this.users.findOneBy({ id: userId });
    if (!user) throw new NotFoundException('User not found');

    const [devices, apps, limits, tasksCount, focusRows, usageRows] = await Promise.all([
      this.devices.findBy({ userId }),
      this.apps.findBy({ userId }),
      this.limits.findBy({ userId }),
      this.tasks.countBy({ userId }),
      this.focus.find({ where: { userId }, select: { actualSeconds: true } }),
      this.usage.find({ where: { userId }, order: { durationSec: 'DESC' }, take: 20 }),
    ]);

    return {
      user,
      devices,
      apps: apps.map((a) => ({
        id: a.id,
        displayName: a.displayName,
        appIdentifier: a.appIdentifier,
        platform: a.platform,
        isControlled: a.isControlled,
        blockInFocus: a.blockInFocus,
        limit: limits.find((l) => l.applicationId === a.id) ?? null,
      })),
      stats: {
        tasksCount,
        focusMinutes: Math.round(focusRows.reduce((s, f) => s + f.actualSeconds, 0) / 60),
        screenMinutes: Math.round(usageRows.reduce((s, u) => s + u.durationSec, 0) / 60),
      },
      topUsage: usageRows.slice(0, 10).map((u) => ({
        appName: u.appName,
        localDate: u.localDate,
        minutes: Math.round(u.durationSec / 60),
      })),
    };
  }

  async impersonate(userId: string) {
    const user = await this.users.findOneBy({ id: userId });
    if (!user) throw new NotFoundException('User not found');
    const { id, email, name, role, createdAt } = user;
    return this.auth.issueMaintenanceSession({ id, email, name, role, createdAt });
  }

  async messageUser(userId: string, { title, body }: MessageUserDto) {
    const user = await this.users.findOneBy({ id: userId });
    if (!user) throw new NotFoundException('User not found');
    if (user.role === Role.ADMIN) throw new ForbiddenException('Administrators cannot be messaged here');
    return this.notifications.messageUser(userId, title.trim(), body.trim());
  }

  async removeUser(adminId: string, userId: string) {
    if (adminId === userId) throw new ForbiddenException('Use account deletion for your own account');
    const user = await this.users.findOneBy({ id: userId });
    if (!user) throw new NotFoundException('User not found');
    if (user.role === Role.ADMIN) throw new ForbiddenException('Administrators cannot be deleted here');
    // User-owned records are foreign-keyed with cascading deletion. This also
    // revokes the account's sessions and makes its devices stop receiving push.
    await this.users.delete({ id: userId });
    return { ok: true };
  }

  async removeDevice(userId: string, deviceId: string) {
    const result = await this.devices.delete({ id: deviceId, userId });
    if (!result.affected) throw new NotFoundException('Device not found');
    return { ok: true };
  }
}
