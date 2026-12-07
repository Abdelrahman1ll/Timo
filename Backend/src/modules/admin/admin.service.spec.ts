import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { hash } from 'argon2';
import { Role } from '../../common/auth';
import { AppLimit } from '../app-limits/entities/app-limit.entity';
import { Application } from '../applications/entities/application.entity';
import { AuthService } from '../auth/auth.service';
import { Device } from '../devices/entities/device.entity';
import { FocusSession } from '../focus/entities/focus-session.entity';
import { Task } from '../tasks/entities/task.entity';
import { UsageRecord } from '../usage-tracking/entities/usage-record.entity';
import { NotificationsService } from '../notifications/notifications.service';
import { User } from '../users/entities/user.entity';
import { AdminService } from './admin.service';

describe('AdminService', () => {
  const setup = async () => {
    const users = { findOne: jest.fn().mockResolvedValue(null), findOneBy: jest.fn().mockResolvedValue(null), update: jest.fn(), find: jest.fn().mockResolvedValue([]) };
    const devices = { find: jest.fn().mockResolvedValue([]), findBy: jest.fn().mockResolvedValue([]), delete: jest.fn() };
    const tasks = { find: jest.fn().mockResolvedValue([]), countBy: jest.fn().mockResolvedValue(0) };
    const focus = { find: jest.fn().mockResolvedValue([]) };
    const usage = { find: jest.fn().mockResolvedValue([]) };
    const apps = { findBy: jest.fn().mockResolvedValue([]) };
    const limits = { findBy: jest.fn().mockResolvedValue([]) };
    const auth = { issueMaintenanceSession: jest.fn().mockResolvedValue({ accessToken: 'a', refreshToken: 'r' }) };
    const notifications = { messageUser: jest.fn().mockResolvedValue({ pushed: 1 }) };
    const config = { get: jest.fn((k: string) => (k === 'ADMIN_EMAIL' ? 'admin@timo.app' : k === 'ADMIN_PASSWORD' ? 'Admin@123456' : 'Timo Admin')) };
    const database = {
      transaction: jest.fn(async (cb) =>
        cb({
          getRepository: () => ({
            insert: jest.fn().mockResolvedValue({ identifiers: [{ id: 'a1' }] }),
            findOneByOrFail: jest.fn().mockResolvedValue({ id: 'a1', email: 'admin@timo.app', role: Role.ADMIN }),
          }),
        }),
      ),
    };

    const module = await Test.createTestingModule({
      providers: [
        AdminService,
        { provide: ConfigService, useValue: config },
        { provide: AuthService, useValue: auth },
        { provide: NotificationsService, useValue: notifications },
        { provide: DataSource, useValue: database },
        { provide: getRepositoryToken(User), useValue: users },
        { provide: getRepositoryToken(Device), useValue: devices },
        { provide: getRepositoryToken(Task), useValue: tasks },
        { provide: getRepositoryToken(FocusSession), useValue: focus },
        { provide: getRepositoryToken(UsageRecord), useValue: usage },
        { provide: getRepositoryToken(Application), useValue: apps },
        { provide: getRepositoryToken(AppLimit), useValue: limits },
      ],
    }).compile();

    return { subject: module.get(AdminService), users, auth };
  };

  it('seeds admin account from env when missing', async () => {
    const { subject } = await setup();
    const created = await subject.seedAdmin('admin@timo.app', 'Admin@123456', 'Timo Admin');
    expect(created.role).toBe(Role.ADMIN);
  });

  it('resets the password of an existing account to the env password and makes it admin', async () => {
    const { subject, users } = await setup();
    users.findOne.mockResolvedValue({ id: 'u1', email: 'admin@timo.app', role: Role.PARENT, passwordHash: await hash('old-password') });
    const admin = await subject.seedAdmin('admin@timo.app', 'Admin@123456', 'Timo Admin');
    expect(users.update).toHaveBeenCalledWith({ id: 'u1' }, { role: Role.ADMIN, passwordHash: expect.any(String) });
    expect(admin).not.toHaveProperty('passwordHash');
  });

  it('leaves an admin whose password already matches untouched', async () => {
    const { subject, users } = await setup();
    users.findOne.mockResolvedValue({ id: 'u1', email: 'admin@timo.app', role: Role.ADMIN, passwordHash: await hash('Admin@123456') });
    await subject.seedAdmin('admin@timo.app', 'Admin@123456', 'Timo Admin');
    expect(users.update).not.toHaveBeenCalled();
  });

  it('returns overview totals and customer list', async () => {
    const { subject, users } = await setup();
    users.find.mockResolvedValue([{ id: 'u1', name: 'Ali', email: 'ali@example.com', role: Role.PARENT, createdAt: new Date() }]);
    const result = await subject.overview();
    expect(result.totals.users).toBe(1);
    expect(result.users[0].email).toBe('ali@example.com');
  });

  it('issues a maintenance session for impersonation', async () => {
    const { subject, users, auth } = await setup();
    users.findOneBy.mockResolvedValue({ id: 'u1', email: 'ali@example.com', name: 'Ali', role: Role.PARENT, createdAt: new Date() });
    await subject.impersonate('u1');
    expect(auth.issueMaintenanceSession).toHaveBeenCalled();
  });
});
