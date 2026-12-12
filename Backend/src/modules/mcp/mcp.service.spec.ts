import { UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AppLimit } from '../app-limits/entities/app-limit.entity';
import { AppLimitsService } from '../app-limits/app-limits.service';
import { Application } from '../applications/entities/application.entity';
import { ApplicationsService } from '../applications/applications.service';
import { TasksService } from '../tasks/tasks.service';
import { UsageTrackingService } from '../usage-tracking/usage-tracking.service';
import { User } from '../users/entities/user.entity';
import { McpAction } from './entities/mcp-action.entity';
import { McpConnection } from './entities/mcp-connection.entity';
import { AppTools } from './helpers/app-tools';
import { McpService } from './mcp.service';

describe('McpService', () => {
  const setup = async () => {
    const jwt = new JwtService({ secret: 'test-secret' });
    const users = { existsBy: jest.fn().mockResolvedValue(true) };
    const tasks = { agenda: jest.fn().mockResolvedValue({ items: [], overdue: [], unscheduled: [] }), create: jest.fn(), remove: jest.fn(), setCompleted: jest.fn() };
    const usage = { summary: jest.fn().mockResolvedValue({ totalSec: 600, days: [], apps: [] }) };
    const applications = { update: jest.fn() };
    const limits = { create: jest.fn(), update: jest.fn(), remove: jest.fn() };
    const appRepo = { findBy: jest.fn().mockResolvedValue([]), findOneBy: jest.fn().mockResolvedValue(null) };
    const limitRepo = { findBy: jest.fn().mockResolvedValue([]), findOneBy: jest.fn().mockResolvedValue(null) };
    const actionRepo = {
      delete: jest.fn().mockResolvedValue({}),
      create: jest.fn((x) => x),
      save: jest.fn(async (x) => ({ id: 'a1', ...x })),
      find: jest.fn().mockResolvedValue([]),
      findOneBy: jest.fn().mockResolvedValue(null),
    };
    const connRepo = {
      findOneBy: jest.fn().mockResolvedValue(null),
      create: jest.fn((x) => x),
      save: jest.fn(async (x) => ({ id: 'c1', ...x })),
    };

    const module = await Test.createTestingModule({
      providers: [
        McpService,
        { provide: AppTools, useValue: { list: () => [], call: jest.fn().mockRejectedValue(new Error('Unknown tool')) } },
        { provide: JwtService, useValue: jwt },
        { provide: TasksService, useValue: tasks },
        { provide: UsageTrackingService, useValue: usage },
        { provide: ApplicationsService, useValue: applications },
        { provide: AppLimitsService, useValue: limits },
        { provide: getRepositoryToken(User), useValue: users },
        { provide: getRepositoryToken(Application), useValue: appRepo },
        { provide: getRepositoryToken(AppLimit), useValue: limitRepo },
        { provide: getRepositoryToken(McpAction), useValue: actionRepo },
        { provide: getRepositoryToken(McpConnection), useValue: connRepo },
      ],
    }).compile();

    return { subject: module.get(McpService), tasks, usage, actionRepo, connRepo };
  };

  it('issues and verifies an MCP token', async () => {
    const { subject } = await setup();
    const token = subject.issueToken('u1');
    const user = await subject.verifyToken(token);
    expect(user.id).toBe('u1');
  });

  it('rejects missing or invalid tokens', async () => {
    const { subject } = await setup();
    await expect(subject.verifyToken('')).rejects.toThrow(UnauthorizedException);
    await expect(subject.verifyToken('bad-token')).rejects.toThrow(UnauthorizedException);
  });

  it('exposes only scoped productivity and app-control tools', async () => {
    const { subject } = await setup();
    const res = await subject.handleRpc({ id: 'u1', sessionId: 'mcp', deviceId: null }, { id: 1, method: 'tools/list' });
    const names = (res as { result: { tools: { name: string }[] } }).result.tools.map((t) => t.name);
    expect(names).toEqual([
      'list_tasks',
      'create_task',
      'complete_task',
      'get_screen_time',
      'list_controlled_apps',
      'set_app_limit',
      'update_app_control',
    ]);
  });

  it('creates tasks and records an undoable action via tools/call', async () => {
    const { subject, tasks, actionRepo } = await setup();
    tasks.create.mockResolvedValue({ id: 't1', title: 'Read', date: '2026-12-06', dueTime: null, priority: 'MEDIUM' });
    const res = await subject.handleRpc(
      { id: 'u1', sessionId: 'mcp', deviceId: null },
      { id: 2, method: 'tools/call', params: { name: 'create_task', arguments: { title: 'Read' } } },
    );
    expect(tasks.create).toHaveBeenCalled();
    expect(actionRepo.save).toHaveBeenCalled();
    expect((res as { result: { content: { text: string }[] } }).result.content[0].text).toContain('Read');

    actionRepo.findOneBy.mockResolvedValue({
      id: 'a1',
      userId: 'u1',
      undoPayload: { kind: 'delete_task', taskId: 't1' },
      revertedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
    });
    await subject.undoAction({ id: 'u1', sessionId: 's1', deviceId: null }, 'a1');
    expect(tasks.remove).toHaveBeenCalledWith({ id: 'u1', sessionId: 's1', deviceId: null }, 't1');
  });
});
