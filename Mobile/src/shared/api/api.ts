import { createApi } from '@reduxjs/toolkit/query/react';
import type { ApiRequest } from '../offline/requests';
import { baseQuery } from './baseQuery';
import type { Dashboard, Device, FocusSession, FocusStats, NotificationItem, Report, Session, Snapshot, UsageSummary, User } from './types';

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
  tagTypes: ['Server', 'Notifications', 'Devices'],
  refetchOnReconnect: true,
  endpoints: (build) => ({
    login: build.mutation<Session, Credentials>({ query: (body) => ({ url: '/auth/login', method: 'POST', body }) }),
    register: build.mutation<Session, Credentials & { name: string; timezone: string }>({
      query: (body) => ({ url: '/auth/register', method: 'POST', body }),
    }),
    logout: build.mutation<void, { refreshToken: string }>({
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

    notifications: build.query<{ items: NotificationItem[]; unread: number }, void>({
      query: () => '/notifications?limit=50',
      providesTags: ['Notifications'],
    }),
    markRead: build.mutation<void, string>({
      query: (id) => ({ url: `/notifications/${id}/read`, method: 'POST' }),
      invalidatesTags: ['Notifications'],
    }),
    markAllRead: build.mutation<void, void>({
      query: () => ({ url: '/notifications/read-all', method: 'POST' }),
      invalidatesTags: ['Notifications'],
    }),

    devices: build.query<Device[], void>({ query: () => '/devices', providesTags: ['Devices'] }),
    removeDevice: build.mutation<void, string>({
      query: (id) => ({ url: `/devices/${id}`, method: 'DELETE' }),
      invalidatesTags: ['Devices'],
    }),
    updateProfile: build.mutation<User, { name: string }>({
      query: (body) => ({ url: '/users/me', method: 'PATCH', body }),
    }),
    changePassword: build.mutation<void, { currentPassword: string; newPassword: string }>({
      query: (body) => ({ url: '/users/me/password', method: 'POST', body }),
    }),
    deleteAccount: build.mutation<void, { password: string }>({
      query: (body) => ({ url: '/users/me', method: 'DELETE', body }),
    }),
  }),
});
