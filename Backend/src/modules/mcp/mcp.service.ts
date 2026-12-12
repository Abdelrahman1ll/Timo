import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { verify } from 'argon2';
import { createHash } from 'node:crypto';
import { LessThanOrEqual, MoreThan, Repository } from 'typeorm';
import type { AuthUser } from '../../common/auth';
import { AppLimit, LimitScope } from '../app-limits/entities/app-limit.entity';
import { AppLimitsService } from '../app-limits/app-limits.service';
import { Application } from '../applications/entities/application.entity';
import { ApplicationsService } from '../applications/applications.service';
import type { TaskPriority } from '../tasks/entities/task.entity';
import { TasksService } from '../tasks/tasks.service';
import { UsageTrackingService } from '../usage-tracking/usage-tracking.service';
import { User } from '../users/entities/user.entity';
import { McpAction, type UndoPayload } from './entities/mcp-action.entity';
import { McpConnection } from './entities/mcp-connection.entity';
import { AppTools } from './helpers/app-tools';

interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

interface McpPayload {
  sub: string;
  purpose: 'mcp';
  ver?: number;
}

const PROTOCOL_VERSION = '2024-11-05';

const TOOLS = [
  {
    name: 'list_tasks',
    description: 'List your tasks for a given date (defaults to today). Does not expose notifications or account data.',
    inputSchema: {
      type: 'object',
      properties: {
        date: { type: 'string', description: 'Local date in YYYY-MM-DD format (defaults to today).' },
      },
    },
  },
  {
    name: 'create_task',
    description: 'Add a new task to your Timo schedule.',
    inputSchema: {
      type: 'object',
      required: ['title'],
      properties: {
        title: { type: 'string', description: 'Task title (max 200 chars).' },
        date: { type: 'string', description: 'Optional local date YYYY-MM-DD.' },
        dueTime: { type: 'string', description: 'Optional due time HH:mm.' },
        priority: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH'], description: 'Task priority.' },
        notes: { type: 'string', description: 'Optional notes.' },
      },
    },
  },
  {
    name: 'complete_task',
    description: 'Mark a task as completed or reopen it.',
    inputSchema: {
      type: 'object',
      required: ['id', 'completed'],
      properties: {
        id: { type: 'string', description: 'Task UUID.' },
        completed: { type: 'boolean', description: 'True to complete, false to reopen.' },
        date: { type: 'string', description: 'Optional occurrence date YYYY-MM-DD.' },
      },
    },
  },
  {
    name: 'get_screen_time',
    description: 'Get screen time summary and per-app usage minutes for a date range.',
    inputSchema: {
      type: 'object',
      properties: {
        from: { type: 'string', description: 'Start date YYYY-MM-DD (defaults to today).' },
        to: { type: 'string', description: 'End date YYYY-MM-DD (defaults to today).' },
      },
    },
  },
  {
    name: 'list_controlled_apps',
    description: 'List apps you have added to Timo control and their current daily limits.',
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'set_app_limit',
    description: 'Set or update the daily screen-time limit (in minutes) for a controlled app.',
    inputSchema: {
      type: 'object',
      required: ['applicationId'],
      properties: {
        applicationId: { type: 'string', description: 'Application UUID from list_controlled_apps.' },
        dailyMinutes: { type: ['number', 'null'], description: 'Daily minutes allowed (0 to block, null to remove daily cap).' },
        isEnabled: { type: 'boolean', description: 'Whether the limit is active (default true).' },
      },
    },
  },
  {
    name: 'update_app_control',
    description: 'Enable or disable control or focus-mode blocking for a controlled app.',
    inputSchema: {
      type: 'object',
      required: ['applicationId'],
      properties: {
        applicationId: { type: 'string', description: 'Application UUID from list_controlled_apps.' },
        isControlled: { type: 'boolean', description: 'Whether Timo manages this app.' },
        blockInFocus: { type: 'boolean', description: 'Whether to block this app during focus sessions.' },
      },
    },
  },
];

const RETENTION_MS = 10 * 24 * 60 * 60 * 1000;

@Injectable()
export class McpService {
  constructor(
    private readonly jwt: JwtService,
    private readonly tasks: TasksService,
    private readonly usage: UsageTrackingService,
    private readonly applications: ApplicationsService,
    private readonly limits: AppLimitsService,
    @InjectRepository(User) private readonly users: Repository<User>,
    @InjectRepository(Application) private readonly appRepo: Repository<Application>,
    @InjectRepository(AppLimit) private readonly limitRepo: Repository<AppLimit>,
    @InjectRepository(McpAction) private readonly actionRepo: Repository<McpAction>,
    @InjectRepository(McpConnection) private readonly connRepo: Repository<McpConnection>,
    private readonly app: AppTools,
  ) {}

  private async ensureConnection(userId: string) {
    let conn = await this.connRepo.findOneBy({ userId });
    if (!conn) {
      conn = await this.connRepo.save(this.connRepo.create({ userId, clientName: null, isEnabled: true, tokenVersion: 1, lastUsedAt: null }));
    }
    return conn;
  }

  async getConnectionInfo(userId: string) {
    const conn = await this.ensureConnection(userId);
    return {
      token: this.issueToken(userId, conn.tokenVersion),
      endpoint: '/mcp',
      clientName: conn.clientName,
      isEnabled: conn.isEnabled,
      lastUsedAt: conn.lastUsedAt,
    };
  }

  async setEnabled(userId: string, isEnabled: boolean) {
    const conn = await this.ensureConnection(userId);
    conn.isEnabled = isEnabled;
    await this.connRepo.save(conn);
    return this.getConnectionInfo(userId);
  }

  async disconnect(userId: string) {
    const conn = await this.ensureConnection(userId);
    conn.tokenVersion += 1;
    conn.clientName = null;
    conn.isEnabled = true;
    conn.lastUsedAt = null;
    await this.connRepo.save(conn);
    return this.getConnectionInfo(userId);
  }

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async purgeExpired() {
    await this.actionRepo.delete({ expiresAt: LessThanOrEqual(new Date()) });
  }

  private async recordAction(userId: string, toolName: string, summary: string, undoPayload: UndoPayload) {
    const expiresAt = new Date(Date.now() + RETENTION_MS);
    await this.actionRepo.save(this.actionRepo.create({ userId, toolName, summary, undoPayload, revertedAt: null, expiresAt }));
  }

  async listActions(userId: string) {
    const now = new Date();
    await this.actionRepo.delete({ userId, expiresAt: LessThanOrEqual(now) });
    const rows = await this.actionRepo.find({
      where: { userId, expiresAt: MoreThan(now) },
      order: { createdAt: 'DESC' },
      take: 100,
    });
    return rows.map((r) => ({
      id: r.id,
      toolName: r.toolName,
      summary: r.summary,
      revertedAt: r.revertedAt,
      createdAt: r.createdAt,
      expiresAt: r.expiresAt,
      canUndo: r.undoPayload?.kind !== 'none',
    }));
  }

  async undoAction(user: AuthUser, id: string) {
    const action = await this.actionRepo.findOneBy({ id, userId: user.id });
    if (!action || action.expiresAt <= new Date()) throw new NotFoundException('Action not found or expired');
    if (action.revertedAt) throw new BadRequestException('Action already reverted');

    const payload = action.undoPayload;
    if (payload.kind === 'none') throw new BadRequestException('This action cannot be taken back');
    switch (payload.kind) {
      case 'delete_task':
        await this.tasks.remove(user, payload.taskId);
        break;
      case 'set_task_completed':
        await this.tasks.setCompleted(user, payload.taskId, payload.completed, payload.date);
        break;
      case 'delete_limit':
        await this.limits.remove(user, payload.limitId);
        break;
      case 'restore_limit':
        await this.limits.update(user, payload.limitId, { dailyMinutes: payload.dailyMinutes, isEnabled: payload.isEnabled });
        break;
      case 'restore_app':
        await this.applications.update(user, payload.applicationId, {
          isControlled: payload.isControlled,
          blockInFocus: payload.blockInFocus,
        });
        break;
    }
    action.revertedAt = new Date();
    await this.actionRepo.save(action);
    return { ok: true, id: action.id, revertedAt: action.revertedAt };
  }

  issueToken(userId: string, tokenVersion = 1): string {
    return this.jwt.sign({ sub: userId, purpose: 'mcp', ver: tokenVersion } satisfies McpPayload, { expiresIn: '180d' });
  }

  async authenticateUser(email: string, password: string): Promise<string | null> {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) return null;
    const record = await this.users.findOne({
      where: { email: cleanEmail },
      select: { id: true, passwordHash: true },
    });
    if (!record?.passwordHash) return null;
    const ok = await verify(record.passwordHash, password).catch(() => false);
    return ok ? record.id : null;
  }

  issueAuthCode(params: {
    userId: string;
    clientId: string;
    redirectUri: string;
    codeChallenge?: string;
    codeChallengeMethod?: string;
  }): string {
    return this.jwt.sign(
      {
        sub: params.userId,
        purpose: 'mcp_code',
        clientId: params.clientId,
        redirectUri: params.redirectUri,
        codeChallenge: params.codeChallenge,
        codeChallengeMethod: params.codeChallengeMethod,
      },
      { expiresIn: '5m' },
    );
  }

  async exchangeAuthCode(params: { code: string; redirectUri?: string; codeVerifier?: string }) {
    let payload: {
      sub: string;
      purpose: string;
      redirectUri?: string;
      codeChallenge?: string;
      codeChallengeMethod?: string;
    };
    try {
      payload = await this.jwt.verifyAsync(params.code);
    } catch {
      throw new UnauthorizedException('Invalid or expired authorization code');
    }
    if (payload.purpose !== 'mcp_code' || !payload.sub) {
      throw new UnauthorizedException('Invalid authorization code');
    }
    if (payload.redirectUri && params.redirectUri && payload.redirectUri !== params.redirectUri) {
      throw new BadRequestException('redirect_uri mismatch');
    }
    if (payload.codeChallenge) {
      const verifier = params.codeVerifier ?? '';
      const method = (payload.codeChallengeMethod ?? 'plain').toUpperCase();
      const computed = method === 'S256' ? createHash('sha256').update(verifier).digest('base64url') : verifier;
      if (computed !== payload.codeChallenge) {
        throw new UnauthorizedException('Invalid PKCE code_verifier');
      }
    }
    const conn = await this.ensureConnection(payload.sub);
    return {
      access_token: this.issueToken(payload.sub, conn.tokenVersion),
      token_type: 'Bearer',
      expires_in: 180 * 24 * 60 * 60,
    };
  }

  async verifyToken(token: string): Promise<AuthUser> {
    if (!token) throw new UnauthorizedException('Missing MCP token');
    let payload: McpPayload;
    try {
      payload = await this.jwt.verifyAsync<McpPayload>(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired MCP token');
    }
    if (payload.purpose !== 'mcp' || !payload.sub) {
      throw new UnauthorizedException('Invalid MCP token purpose');
    }
    const exists = await this.users.existsBy({ id: payload.sub });
    if (!exists) throw new UnauthorizedException('Account not found');
    const conn = await this.connRepo.findOneBy({ userId: payload.sub });
    if (conn) {
      if (payload.ver !== undefined && conn.tokenVersion !== payload.ver) {
        throw new UnauthorizedException('MCP connection was revoked');
      }
      if (!conn.isEnabled) {
        throw new UnauthorizedException('MCP connection is paused');
      }
    }
    return { id: payload.sub, sessionId: 'mcp', deviceId: null };
  }

  async handleRpc(user: AuthUser, req: JsonRpcRequest) {
    const id = req.id ?? null;
    try {
      switch (req.method) {
        case 'initialize': {
          const clientInfo = req.params?.clientInfo as { name?: string } | undefined;
          const clientName = typeof clientInfo?.name === 'string' && clientInfo.name.trim() ? clientInfo.name.trim().slice(0, 120) : 'AI Assistant';
          const conn = await this.ensureConnection(user.id);
          conn.clientName = clientName;
          conn.lastUsedAt = new Date();
          await this.connRepo.save(conn);
          return {
            jsonrpc: '2.0',
            id,
            result: {
              protocolVersion: PROTOCOL_VERSION,
              capabilities: { tools: {} },
              serverInfo: { name: 'timo-mcp', version: '1.0.0' },
            },
          };
        }
        case 'notifications/initialized':
          return null;
        case 'ping':
          return { jsonrpc: '2.0', id, result: {} };
        case 'tools/list':
          return { jsonrpc: '2.0', id, result: { tools: [...TOOLS, ...this.app.list()] } };
        case 'tools/call': {
          const name = String(req.params?.name ?? '');
          const args = (req.params?.arguments as Record<string, unknown> | undefined) ?? {};
          const data = await this.callTool(user, name, args);
          return {
            jsonrpc: '2.0',
            id,
            result: { content: [{ type: 'text', text: JSON.stringify(data, null, 2) }] },
          };
        }
        default:
          return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${req.method}` } };
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Tool execution failed';
      return {
        jsonrpc: '2.0',
        id,
        result: { isError: true, content: [{ type: 'text', text: message }] },
      };
    }
  }

  private todayUtc() {
    return new Date().toISOString().slice(0, 10);
  }

  private async callTool(user: AuthUser, name: string, args: Record<string, unknown>) {
    switch (name) {
      case 'list_tasks': {
        const date = typeof args.date === 'string' && args.date ? args.date : this.todayUtc();
        const agenda = await this.tasks.agenda(user.id, date);
        return [...agenda.items, ...agenda.unscheduled, ...agenda.overdue].map((t) => ({
          id: t.id,
          title: t.title,
          date: t.date,
          dueTime: t.dueTime,
          priority: t.priority,
          completed: 'completed' in t ? t.completed : !!t.completedAt,
        }));
      }
      case 'create_task': {
        const title = String(args.title ?? '').trim();
        if (!title) throw new Error('title is required');
        const created = await this.tasks.create(user, {
          title,
          date: typeof args.date === 'string' ? args.date : this.todayUtc(),
          dueTime: typeof args.dueTime === 'string' ? args.dueTime : undefined,
          priority: typeof args.priority === 'string' ? (args.priority as TaskPriority) : undefined,
          notes: typeof args.notes === 'string' ? args.notes : undefined,
        });
        await this.recordAction(user.id, 'create_task', title, { kind: 'delete_task', taskId: created.id });
        return { id: created.id, title: created.title, date: created.date, dueTime: created.dueTime, priority: created.priority };
      }
      case 'complete_task': {
        const id = String(args.id ?? '');
        const completed = Boolean(args.completed);
        const date = typeof args.date === 'string' ? args.date : undefined;
        const result = await this.tasks.setCompleted(user, id, completed, date);
        await this.recordAction(user.id, 'complete_task', `${completed ? 'Complete' : 'Reopen'} task`, {
          kind: 'set_task_completed',
          taskId: id,
          completed: !completed,
          date,
        });
        return result;
      }
      case 'get_screen_time': {
        const today = this.todayUtc();
        const from = typeof args.from === 'string' && args.from ? args.from : today;
        const to = typeof args.to === 'string' && args.to ? args.to : from;
        const summary = await this.usage.summary(user.id, { from, to });
        return {
          from,
          to,
          totalMinutes: Math.round(summary.totalSec / 60),
          apps: summary.apps.slice(0, 20).map((a) => ({
            appName: a.appName,
            appIdentifier: a.appIdentifier,
            minutes: Math.round(a.durationSec / 60),
          })),
        };
      }
      case 'list_controlled_apps': {
        const [apps, limits] = await Promise.all([
          this.appRepo.findBy({ userId: user.id }),
          this.limitRepo.findBy({ userId: user.id, scope: LimitScope.APP }),
        ]);
        const byApp = new Map(limits.map((l) => [l.applicationId, l]));
        return apps.map((a) => {
          const limit = byApp.get(a.id);
          return {
            id: a.id,
            displayName: a.displayName,
            appIdentifier: a.appIdentifier,
            platform: a.platform,
            isControlled: a.isControlled,
            blockInFocus: a.blockInFocus,
            limit: limit ? { id: limit.id, dailyMinutes: limit.dailyMinutes, isEnabled: limit.isEnabled } : null,
          };
        });
      }
      case 'set_app_limit': {
        const applicationId = String(args.applicationId ?? '');
        const dailyMinutes = args.dailyMinutes === null ? null : Number(args.dailyMinutes);
        const isEnabled = args.isEnabled === undefined ? true : Boolean(args.isEnabled);
        const app = await this.appRepo.findOneBy({ id: applicationId, userId: user.id });
        const existing = await this.limitRepo.findOneBy({ userId: user.id, scope: LimitScope.APP, applicationId });
        if (existing) {
          const updated = await this.limits.update(user, existing.id, { dailyMinutes, isEnabled });
          await this.recordAction(user.id, 'set_app_limit', `${app?.displayName ?? applicationId}: ${dailyMinutes ?? '∞'}m`, {
            kind: 'restore_limit',
            limitId: existing.id,
            dailyMinutes: existing.dailyMinutes,
            isEnabled: existing.isEnabled,
          });
          return updated;
        }
        const created = await this.limits.create(user, { scope: LimitScope.APP, applicationId, dailyMinutes, isEnabled });
        await this.recordAction(user.id, 'set_app_limit', `${app?.displayName ?? applicationId}: ${dailyMinutes ?? '∞'}m`, {
          kind: 'delete_limit',
          limitId: created.id,
        });
        return created;
      }
      case 'update_app_control': {
        const applicationId = String(args.applicationId ?? '');
        const existing = await this.appRepo.findOneBy({ id: applicationId, userId: user.id });
        const updated = await this.applications.update(user, applicationId, {
          ...(args.isControlled !== undefined ? { isControlled: Boolean(args.isControlled) } : {}),
          ...(args.blockInFocus !== undefined ? { blockInFocus: Boolean(args.blockInFocus) } : {}),
        });
        if (existing) {
          await this.recordAction(user.id, 'update_app_control', existing.displayName, {
            kind: 'restore_app',
            applicationId,
            isControlled: existing.isControlled,
            blockInFocus: existing.blockInFocus,
          });
        }
        return updated;
      }
      default: {
        const result = await this.app.call(user, name, args);
        // Listed for the person to see; only the actions above can also be taken back.
        if (!/^(list_|get_)|^(child_report|child_restrictions|focus_stats|activity_report)$/.test(name)) {
          await this.recordAction(user.id, name, String(args.title ?? args.name ?? name), { kind: 'none' });
        }
        return result;
      }
    }
  }
}
