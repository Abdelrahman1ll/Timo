import { createApi } from '@reduxjs/toolkit/query/react';
import type { ApiRequest } from '../offline/requests';
import { baseQuery } from './baseQuery';
import type {
  AssignedTaskInput,
  ChildControl,
  ChildProgress,
  ChildReport,
  DashboardChild,
  NewAlarm,
  SentAlarm,
  Dashboard,
  Device,
  Family,
  FocusSession,
  FocusStats,
  Facing,
  IceServer,
  LiveKind,
  LiveDiagnostics,
  LiveSession,
  LiveSignal,
  LiveUpdate,
  NotificationItem,
  PairingRequest,
  PairingState,
  ParentRule,
  Report,
  Role,
  Session,
  Snapshot,
  UsageSummary,
  User,
} from './types';

interface Range {
  from: string;
  to: string;
}

interface Credentials {
  email: string;
  password: string;
  device: object;
}

export const api = createApi({
  reducerPath: 'api',
  baseQuery,
  tagTypes: ['Server', 'Notifications', 'Devices', 'Family'],
  refetchOnReconnect: true,
  endpoints: (build) => ({
    login: build.mutation<Session, Credentials>({ query: (body) => ({ url: '/auth/login', method: 'POST', body }) }),
    register: build.mutation<Session, Credentials & { name: string; role: Role; timezone: string }>({
      query: (body) => ({ url: '/auth/register', method: 'POST', body }),
    }),
    forgotPassword: build.mutation<void, { email: string }>({
      query: (body) => ({ url: '/auth/forgot-password', method: 'POST', body }),
    }),
    resetPassword: build.mutation<void, { email: string; code: string; password: string }>({
      query: (body) => ({ url: '/auth/reset-password', method: 'POST', body }),
    }),
    /** A child linked to a parent sends the parent's password, or stays signed in. */
    logout: build.mutation<void, { refreshToken: string; parentPassword?: string }>({
      query: (body) => ({ url: '/auth/logout', method: 'POST', body }),
    }),
    /** Replays one queued offline change. */
    send: build.mutation<unknown, ApiRequest>({ query: (request) => request }),
    snapshot: build.query<Snapshot, number>({ query: (since) => `/sync/snapshot?since=${since}` }),
    acknowledge: build.mutation<unknown, { deviceId: string; version: number }>({
      query: (body) => ({ url: '/sync/ack', method: 'POST', body }),
    }),
    updateDevice: build.mutation<unknown, { id: string; pushToken?: string; capabilities?: Record<string, boolean> }>({
      query: ({ id, ...body }) => ({ url: `/devices/${id}`, method: 'PATCH', body }),
    }),
    heartbeatToken: build.mutation<{ token: string }, string>({
      query: (deviceId) => ({ url: `/devices/${deviceId}/heartbeat-token`, method: 'POST' }),
    }),
    uploadUsage: build.mutation<unknown, { deviceId: string; records: object[] }>({
      query: (body) => ({ url: '/usage/batch', method: 'POST', body }),
    }),
    reportDeliveries: build.mutation<unknown, { deviceId: string; items: object[] }>({
      query: (body) => ({ url: '/notifications/deliveries', method: 'POST', body }),
    }),

    dashboard: build.query<Dashboard, string>({
      query: (date) => `/analytics/dashboard?date=${date}`,
      providesTags: ['Server'],
    }),
    report: build.query<Report, Range>({
      query: ({ from, to }) => `/analytics/report?from=${from}&to=${to}`,
      providesTags: ['Server'],
    }),
    focusStats: build.query<FocusStats, string>({
      query: (date) => `/focus/stats?date=${date}`,
      providesTags: ['Server'],
    }),
    focusSessions: build.query<FocusSession[], Range>({
      query: ({ from, to }) => `/focus/sessions?from=${from}&to=${to}`,
      providesTags: ['Server'],
    }),
    usageSummary: build.query<UsageSummary, Range>({
      query: ({ from, to }) => `/usage/summary?from=${from}&to=${to}`,
      providesTags: ['Server'],
    }),
    mcpConnection: build.query<{ token: string; endpoint: string; clientName: string | null; isEnabled: boolean; lastUsedAt: string | null }, void>({
      query: () => '/mcp/connection',
      providesTags: ['Server'],
    }),
    setMcpEnabled: build.mutation<{ isEnabled: boolean }, boolean>({
      query: (isEnabled) => ({ url: '/mcp/connection', method: 'PATCH', body: { isEnabled } }),
      invalidatesTags: ['Server'],
    }),
    disconnectMcp: build.mutation<unknown, void>({
      query: () => ({ url: '/mcp/disconnect', method: 'POST' }),
      invalidatesTags: ['Server'],
    }),
    mcpActions: build.query<{ id: string; toolName: string; summary: string; revertedAt: string | null; createdAt: string; expiresAt: string; canUndo?: boolean }[], void>({
      query: () => '/mcp/actions',
      providesTags: ['Server'],
    }),
    undoMcpAction: build.mutation<{ ok: boolean }, string>({
      query: (id) => ({ url: `/mcp/actions/${id}/undo`, method: 'POST' }),
      invalidatesTags: ['Server'],
    }),

    adminOverview: build.query<
      {
        totals: { users: number; parents: number; children: number; devices: number; activeToday: number; tasks: number; focusMinutes: number; screenMinutes: number };
        users: { id: string; name: string; email: string; role: string; createdAt: string; devicesCount: number; lastSyncAt: string | null; tasksCount: number; focusMinutes: number; screenMinutes: number }[];
      },
      string | void
    >({
      query: (q) => (q ? `/admin/overview?q=${encodeURIComponent(q)}` : '/admin/overview'),
      providesTags: ['Server'],
    }),
    adminUserDetail: build.query<
      {
        user: { id: string; name: string; email: string; role: string; createdAt: string };
        devices: { id: string; name: string; platform: string; lastSeenAt: string; lastSyncAt: string | null }[];
        apps: { id: string; displayName: string; appIdentifier: string; platform: string; isControlled: boolean; blockInFocus: boolean; limit: { dailyMinutes: number | null; isEnabled: boolean } | null }[];
        stats: { tasksCount: number; focusMinutes: number; screenMinutes: number };
        topUsage: { appName: string; localDate: string; minutes: number }[];
      },
      string
    >({
      query: (id) => `/admin/users/${id}`,
      providesTags: ['Server'],
    }),
    adminImpersonate: build.mutation<{ user: User; deviceId: string | null; accessToken: string; refreshToken: string }, string>({
      query: (id) => ({ url: `/admin/users/${id}/impersonate`, method: 'POST' }),
    }),
    adminRemoveDevice: build.mutation<{ ok: boolean }, { userId: string; deviceId: string }>({
      query: ({ userId, deviceId }) => ({ url: `/admin/users/${userId}/devices/${deviceId}`, method: 'DELETE' }),
      invalidatesTags: ['Server'],
    }),
    adminMessageUser: build.mutation<{ pushed: number }, { userId: string; title: string; body: string }>({
      query: ({ userId, ...body }) => ({ url: `/admin/users/${userId}/message`, method: 'POST', body }),
    }),
    adminRemoveUser: build.mutation<{ ok: boolean }, string>({
      query: (userId) => ({ url: `/admin/users/${userId}`, method: 'DELETE' }),
      invalidatesTags: ['Server'],
    }),

    notifications: build.query<{ items: NotificationItem[]; unread: number }, void>({
      query: () => '/notifications?limit=50',
      // Also tagged Server, so the count on the bell is fresh after every sync.
      providesTags: ['Notifications', 'Server'],
    }),
    markRead: build.mutation<void, string>({
      query: (id) => ({ url: `/notifications/${id}/read`, method: 'POST' }),
      invalidatesTags: ['Notifications'],
    }),
    markAllRead: build.mutation<void, void>({
      query: () => ({ url: '/notifications/read-all', method: 'POST' }),
      invalidatesTags: ['Notifications'],
    }),

    // Also tagged Server, so pulling to refresh reloads them.
    family: build.query<Family, void>({ query: () => '/families/me', providesTags: ['Family', 'Server'] }),
    removeChild: build.mutation<void, string>({
      query: (id) => ({ url: `/families/me/children/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Family'],
    }),
    createPairingCode: build.mutation<{ code: string; expiresAt: string }, void>({
      query: () => ({ url: '/pairing/codes', method: 'POST' }),
    }),
    pairingRequests: build.query<PairingRequest[], void>({ query: () => '/pairing/requests', providesTags: ['Family', 'Server'] }),
    decidePairing: build.mutation<unknown, { id: string; approve: boolean }>({
      query: ({ id, approve }) => ({ url: `/pairing/requests/${id}/${approve ? 'approve' : 'reject'}`, method: 'POST' }),
      invalidatesTags: ['Family'],
    }),
    pairingStatus: build.query<PairingState, void>({ query: () => '/pairing/status', providesTags: ['Family', 'Server'] }),
    requestPairing: build.mutation<PairingState, string>({
      query: (code) => ({ url: '/pairing/requests', method: 'POST', body: { code } }),
      invalidatesTags: ['Family'],
    }),
    cancelPairing: build.mutation<void, string>({
      query: (id) => ({ url: `/pairing/requests/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Family'],
    }),

    startLive: build.mutation<LiveSession & { childOnline: boolean; iceServers: IceServer[] }, { childId: string; kind: LiveKind; facing?: Facing }>({
      query: ({ childId, ...body }) => ({ url: `/monitoring/children/${childId}`, method: 'POST', body }),
    }),
    // What is happening this moment: never served from a cache.
    pendingLive: build.query<{ session: LiveSession | null }, void>({ query: () => '/monitoring/pending', keepUnusedDataFor: 0 }),
    liveSession: build.query<LiveUpdate, { id: string; after: number }>({
      query: ({ id, after }) => `/monitoring/sessions/${id}?after=${after}`,
      keepUnusedDataFor: 0,
    }),
    acceptLive: build.mutation<LiveSession & { iceServers: IceServer[] }, string>({
      query: (id) => ({ url: `/monitoring/sessions/${id}/accept`, method: 'POST' }),
    }),
    declineLive: build.mutation<void, string>({ query: (id) => ({ url: `/monitoring/sessions/${id}/decline`, method: 'POST' }) }),
    endLive: build.mutation<void, string>({ query: (id) => ({ url: `/monitoring/sessions/${id}/end`, method: 'POST' }) }),
    sendLiveSignal: build.mutation<void, { id: string; signal: LiveSignal }>({
      query: ({ id, signal }) => ({ url: `/monitoring/sessions/${id}/signals`, method: 'POST', body: signal }),
    }),
    reportLiveDiagnostics: build.mutation<void, { id: string; report: LiveDiagnostics }>({
      query: ({ id, report }) => ({ url: `/monitoring/sessions/${id}/diagnostics`, method: 'POST', body: report }),
    }),
    switchLiveCamera: build.mutation<LiveSession, { id: string; facing: Facing }>({
      query: ({ id, facing }) => ({ url: `/monitoring/sessions/${id}/camera`, method: 'POST', body: { facing } }),
    }),

    childControl: build.query<ChildControl, string>({
      query: (childId) => `/restrictions/children/${childId}`,
      providesTags: ['Family', 'Server'],
    }),
    reconnectChildDevice: build.mutation<{ connected: boolean }, void>({
      query: () => ({ url: '/restrictions/device', method: 'POST' }),
      invalidatesTags: ['Family'],
    }),
    setParentRule: build.mutation<ParentRule, { childId: string; rule: Partial<ParentRule> & { appIdentifier: string } }>({
      query: ({ childId, rule }) => ({ url: `/restrictions/children/${childId}/rules`, method: 'PUT', body: rule }),
      invalidatesTags: ['Family'],
    }),
    removeParentRule: build.mutation<void, { childId: string; ruleId: string }>({
      query: ({ childId, ruleId }) => ({ url: `/restrictions/children/${childId}/rules/${ruleId}`, method: 'DELETE' }),
      invalidatesTags: ['Family'],
    }),
    reportChildApps: build.mutation<unknown, { apps: { appIdentifier: string; displayName: string; category?: string }[] }>({
      query: (body) => ({ url: '/restrictions/apps', method: 'PUT', body }),
    }),

    parentDashboard: build.query<{ children: DashboardChild[] }, void>({
      query: () => '/child-reports/dashboard',
      providesTags: ['Family', 'Server'],
    }),
    childReport: build.query<ChildReport, { childId: string; from: string; to: string }>({
      query: ({ childId, from, to }) => `/child-reports/${childId}?from=${from}&to=${to}`,
      providesTags: ['Family', 'Server'],
    }),
    childTasks: build.query<ChildProgress, string>({
      query: (childId) => `/child-tasks/${childId}`,
      providesTags: ['Family', 'Server'],
    }),
    verifyParentManagementPassword: build.mutation<void, string>({
      query: (password) => ({ url: '/uninstall-guard/parent/verify', method: 'POST', body: { password } }),
    }),
    /** The parent's password typed on the child's phone; the parent is told what it was for. */
    verifyRemovalPassword: build.mutation<void, { password: string; action?: 'UNINSTALL' | 'PERMISSIONS' | 'PHONE_UNLOCK' }>({
      query: (body) => ({ url: '/uninstall-guard/verify', method: 'POST', body }),
    }),
    authorizeChildRemoval: build.mutation<{ expiresAt: string }, { childId: string; password: string }>({
      query: ({ childId, password }) => ({
        url: `/uninstall-guard/children/${childId}/authorize-removal`,
        method: 'POST',
        body: { password },
      }),
      invalidatesTags: ['Family', 'Server'],
    }),
    consumeRemovalAuthorization: build.mutation<{ expiresAt: string }, string>({
      query: (token) => ({ url: '/uninstall-guard/authorization/consume', method: 'POST', body: { token } }),
    }),
    saveChildTask: build.mutation<unknown, { childId: string; taskId?: string; task: AssignedTaskInput }>({
      query: ({ childId, taskId, task }) => ({
        url: taskId ? `/child-tasks/${childId}/${taskId}` : `/child-tasks/${childId}`,
        method: taskId ? 'PATCH' : 'POST',
        body: task,
      }),
      invalidatesTags: ['Family'],
    }),
    removeChildTask: build.mutation<void, { childId: string; taskId: string }>({
      query: ({ childId, taskId }) => ({ url: `/child-tasks/${childId}/${taskId}`, method: 'DELETE' }),
      invalidatesTags: ['Family'],
    }),
    childAlarms: build.query<SentAlarm[], string>({
      query: (childId) => `/alarms/children/${childId}`,
      providesTags: ['Family', 'Server'],
    }),
    createAlarm: build.mutation<SentAlarm, { childId: string; alarm: NewAlarm }>({
      query: ({ childId, alarm }) => ({ url: `/alarms/children/${childId}`, method: 'POST', body: alarm }),
      invalidatesTags: ['Family'],
    }),
    resendAlarm: build.mutation<SentAlarm, { childId: string; alarmId: string }>({
      query: ({ childId, alarmId }) => ({ url: `/alarms/children/${childId}/${alarmId}/resend`, method: 'POST' }),
      invalidatesTags: ['Family'],
    }),
    removeAlarm: build.mutation<void, { childId: string; alarmId: string }>({
      query: ({ childId, alarmId }) => ({ url: `/alarms/children/${childId}/${alarmId}`, method: 'DELETE' }),
      invalidatesTags: ['Family'],
    }),
    confirmAlarm: build.mutation<void, { id: string; send: number }>({
      query: ({ id, send }) => ({ url: `/alarms/${id}/received`, method: 'POST', body: { send } }),
    }),

    devices: build.query<Device[], void>({ query: () => '/devices', providesTags: ['Devices'] }),
    removeDevice: build.mutation<void, { id: string; parentPassword?: string }>({
      query: ({ id, parentPassword }) => ({ url: `/devices/${id}`, method: 'DELETE', body: parentPassword ? { parentPassword } : {} }),
      invalidatesTags: ['Devices'],
    }),
    updateProfile: build.mutation<User, { name: string }>({
      query: (body) => ({ url: '/users/me', method: 'PATCH', body }),
    }),
    changePassword: build.mutation<void, { currentPassword: string; newPassword: string }>({
      query: (body) => ({ url: '/users/me/password', method: 'POST', body }),
    }),
    /** A child linked to a parent gives the parent's password instead of their own. */
    deleteAccount: build.mutation<void, { password?: string; parentPassword?: string }>({
      query: (body) => ({ url: '/users/me', method: 'DELETE', body }),
    }),
  }),
});
