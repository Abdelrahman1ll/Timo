import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { io } from 'socket.io-client';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { DataSource, In } from 'typeorm';
import { Notification } from '../src/modules/notifications/entities/notification.entity';
import { ReminderDispatcher } from '../src/modules/reminders/helpers/reminder-dispatcher.service';
import { SyncService } from '../src/modules/sync/sync.service';
import { User } from '../src/modules/users/entities/user.entity';

describe('Timo API', () => {
  let app: INestApplication;
  const stamp = Date.now();
  const password = `test-${stamp}-Aa1`;
  const emails = [`a-${stamp}@example.test`, `b-${stamp}@example.test`, `c-${stamp}@example.test`, `p-${stamp}@example.test`, `k-${stamp}@example.test`];
  const device = { installationId: `install-${stamp}`, name: 'Test phone', platform: 'ANDROID' };
  const api = () => request(app.getHttpServer());

  const register = async (email: string) => {
    const res = await api().post('/api/v1/auth/register').send({ email, password, name: 'T', timezone: 'Africa/Cairo', device });
    expect(res.status).toBe(201);
    return res.body as { accessToken: string; refreshToken: string; deviceId: string };
  };

  let alice: Awaited<ReturnType<typeof register>>;
  let bob: Awaited<ReturnType<typeof register>>;
  let carol: Awaited<ReturnType<typeof register>>;
  const as = (who: { accessToken: string }) => ({ Authorization: `Bearer ${who.accessToken}` });

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
    alice = await register(emails[0]);
    bob = await register(emails[1]);
    carol = await register(emails[2]);
  });

  afterAll(async () => {
    await app.get(DataSource).getRepository(User).delete({ email: In(emails) });
    await app.close();
  });

  it('reports health without authentication and protects everything else', async () => {
    await api().get('/api/v1/health').expect(200);
    await api().get('/api/v1/tasks').expect(401);
  });

  it('pushes a due reminder from the server exactly once', async () => {
    await api().patch(`/api/v1/devices/${alice.deviceId}`).set(as(alice)).send({ pushToken: `token-${stamp}` }).expect(200);
    // 09:00 in Africa/Cairo on a winter date is 07:00 UTC; a date of its own keeps other reminders out.
    const task = await api().post('/api/v1/tasks').set(as(alice))
      .send({ title: 'Medicine', date: '2027-01-12', startTime: '09:00', reminders: [{ offsetMinutes: 0, isAlarm: true }] })
      .expect(201);
    const dispatcher = app.get(ReminderDispatcher);
    expect(await dispatcher.dispatch(new Date('2027-01-12T06:59:00Z'))).toBe(0);
    expect(await dispatcher.dispatch(new Date('2027-01-12T07:00:30Z'))).toBe(1);
    expect(await dispatcher.dispatch(new Date('2027-01-12T07:01:30Z'))).toBe(0);

    const stored = await app.get(DataSource).getRepository(Notification).find({
      where: { title: 'Medicine', user: { email: emails[0] } },
      relations: { deliveries: true },
    });
    expect(stored).toHaveLength(1);
    // No push credentials in tests, so the attempt is recorded as failed.
    expect(stored[0].deliveries).toEqual([expect.objectContaining({ channel: 'PUSH', deviceId: alice.deviceId })]);
    await api().delete(`/api/v1/tasks/${task.body.id}`).set(as(alice)).expect(204);
    await api().patch(`/api/v1/devices/${alice.deviceId}`).set(as(alice)).send({ pushToken: null }).expect(200);
  });

  it('rejects duplicate accounts, bad passwords and unknown fields', async () => {
    await api().post('/api/v1/auth/register').send({ email: emails[0], password, name: 'T' }).expect(409);
    await api().post('/api/v1/auth/login').send({ email: emails[0], password: 'wrong-password' }).expect(401);
    await api().patch('/api/v1/settings').set(as(alice)).send({ userId: 'x' }).expect(400);
  });

  it('keeps each user to their own data', async () => {
    const created = await api().post('/api/v1/tasks').set(as(alice))
      .send({ title: 'Private', date: '2026-12-07', startTime: '09:00', reminders: [{ offsetMinutes: 10 }] })
      .expect(201);
    const id = created.body.id;
    await api().get(`/api/v1/tasks/${id}`).set(as(bob)).expect(404);
    await api().patch(`/api/v1/tasks/${id}`).set(as(bob)).send({ title: 'Mine' }).expect(404);
    await api().delete(`/api/v1/tasks/${id}`).set(as(bob)).expect(404);
    await api().post('/api/v1/usage/batch').set(as(bob)).send({ deviceId: alice.deviceId, records: [] }).expect(404);
    await api().delete(`/api/v1/devices/${alice.deviceId}`).set(as(bob)).expect(404);
  });

  it('completes and postpones one occurrence of a repeating task', async () => {
    const { body: task } = await api().post('/api/v1/tasks').set(as(alice))
      .send({ title: 'Daily', date: '2026-12-01', recurrence: 'DAILY' }).expect(201);
    await api().post(`/api/v1/tasks/${task.id}/complete`).set(as(alice)).send({ date: '2026-12-02' }).expect(200);
    await api().post(`/api/v1/tasks/${task.id}/postpone`).set(as(alice))
      .send({ occurrenceDate: '2026-12-03', date: '2026-12-20' }).expect(200);
    const { body } = await api().get('/api/v1/tasks/calendar?from=2026-12-02&to=2026-12-03').set(as(alice)).expect(200);
    const daily = body.map((d: { items: { title: string; completed: boolean }[] }) => d.items.filter((t) => t.title === 'Daily'));
    expect(daily[0]).toMatchObject([{ completed: true }]);
    expect(daily[1]).toEqual([]);
  });

  it('bumps the sync version on change and answers unchanged snapshots cheaply', async () => {
    const first = (await api().get('/api/v1/sync/snapshot').set(as(alice)).expect(200)).body;
    const same = (await api().get(`/api/v1/sync/snapshot?since=${first.version}`).set(as(alice))).body;
    expect(same.changed).toBe(false);
    await api().patch('/api/v1/settings').set(as(alice)).send({ snoozeMinutes: 15 }).expect(200);
    const next = (await api().get(`/api/v1/sync/snapshot?since=${first.version}`).set(as(alice))).body;
    expect(next.changed).toBe(true);
    expect(next.version).toBeGreaterThan(first.version);
    await api().post('/api/v1/sync/ack').set(as(alice)).send({ deviceId: alice.deviceId, version: next.version }).expect(200);
  });

  it('enforces limits, idempotent exceptions and the daily exception cap', async () => {
    const { body: application } = await api().put('/api/v1/applications').set(as(alice))
      .send({ platform: 'ANDROID', appIdentifier: 'com.example.video', displayName: 'Video' }).expect(200);
    const { body: limit } = await api().post('/api/v1/limits').set(as(alice))
      .send({ scope: 'APP', applicationId: application.id, dailyMinutes: 30, maxExceptionsPerDay: 1 }).expect(201);
    await api().post('/api/v1/usage/batch').set(as(alice))
      .send({ deviceId: alice.deviceId, records: [{ appIdentifier: 'com.example.video', appName: 'Video', localDate: '2026-12-05', durationSec: 600 }] })
      .expect(200);
    const grant = { clientId: '3f2b8c1e-6a4d-4c7b-9e0a-1d2f3a4b5c6d', grantedAt: '2026-12-05T10:00:00Z', localDate: '2026-12-05' };
    await api().post(`/api/v1/limits/${limit.id}/exceptions`).set(as(alice)).send(grant).expect(201);
    await api().post(`/api/v1/limits/${limit.id}/exceptions`).set(as(alice)).send(grant).expect(201);
    await api().post(`/api/v1/limits/${limit.id}/exceptions`).set(as(alice))
      .send({ ...grant, clientId: '4f2b8c1e-6a4d-4c7b-9e0a-1d2f3a4b5c6d' }).expect(403);
    const { body: dashboard } = await api().get('/api/v1/analytics/dashboard?date=2026-12-05').set(as(alice)).expect(200);
    expect(dashboard.limits[0]).toMatchObject({ usedMinutes: 10, remainingMinutes: 20 });
  });

  it('serves habits, routines, focus and reminders', async () => {
    const { body: habit } = await api().post('/api/v1/habits').set(as(alice)).send({ title: 'Read', startDate: '2026-12-01' }).expect(201);
    await api().put(`/api/v1/habits/${habit.id}/records/2026-12-05`).set(as(alice)).send({ count: 1 }).expect(200);
    const { body: habits } = await api().get('/api/v1/habits?date=2026-12-05').set(as(alice)).expect(200);
    expect(habits[0].progress).toMatchObject({ done: true, currentStreak: 1 });
    const { body: routine } = await api().post('/api/v1/routines').set(as(alice))
      .send({ name: 'Morning', items: [{ title: 'Stretch', startTime: '07:00', reminderOffset: 0 }] }).expect(201);
    await api().put(`/api/v1/routines/items/${routine.items[0].id}/completions/2026-12-05`).set(as(alice)).expect(200);
    await api().put('/api/v1/focus/sessions/5f2b8c1e-6a4d-4c7b-9e0a-1d2f3a4b5c6d').set(as(alice))
      .send({ plannedMinutes: 25, actualSeconds: 1500, status: 'COMPLETED', startedAt: '2026-12-05T08:00:00Z', localDate: '2026-12-05' })
      .expect(200);
    const { body: stats } = await api().get('/api/v1/focus/stats?date=2026-12-05').set(as(alice)).expect(200);
    expect(stats.todayMinutes).toBe(25);
    const { body: upcoming } = await api().get('/api/v1/reminders/upcoming?from=2026-12-07&to=2026-12-07').set(as(alice)).expect(200);
    expect(upcoming.length).toBeGreaterThanOrEqual(2);
    await api().get('/api/v1/notifications').set(as(alice)).expect(200);
    await api().post('/api/v1/notifications/announcements').send({ title: 'x', body: 'y' }).expect(403);
  });

  it('rotates refresh tokens and revokes the session on reuse', async () => {
    const rotated = (await api().post('/api/v1/auth/refresh').send({ refreshToken: bob.refreshToken }).expect(200)).body;
    await api().get('/api/v1/users/me').set(as(rotated)).expect(200);
    await api().post('/api/v1/auth/refresh').send({ refreshToken: bob.refreshToken }).expect(401);
    await api().get('/api/v1/users/me').set(as(rotated)).expect(401);
  });

  it('sends changes over Socket.IO to the open devices of that user only', async () => {
    await app.listen(0);
    const url = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
    const open = (token: string) => io(url, { auth: { token }, transports: ['websocket'], reconnection: false });
    const event = <T>(socket: ReturnType<typeof open>, name: string) => new Promise<T>((resolve) => socket.once(name, resolve));

    const refused = open('not-a-token');
    expect(((await event<Error>(refused, 'connect_error'))).message).toBe('Unauthorized');

    const second = (await api().post('/api/v1/auth/login')
      .send({ email: emails[0], password, device: { ...device, installationId: `second-${stamp}` } }).expect(200)).body;
    const socket = open(second.accessToken);
    await event(socket, 'connect');
    const received = event<{ data: { type: string } }>(socket, 'message');
    await api().patch('/api/v1/settings').set(as(alice)).send({ snoozeMinutes: 20 }).expect(200);
    expect((await received).data.type).toBe('SYNC');

    // Signing out closes the socket at the next message instead of delivering it.
    await api().post('/api/v1/auth/logout').send({ refreshToken: second.refreshToken }).expect(204);
    const closed = event<string>(socket, 'disconnect');
    await api().patch('/api/v1/settings').set(as(alice)).send({ snoozeMinutes: 25 }).expect(200);
    expect(await closed).toBe('io server disconnect');
    refused.close();
    socket.close();
  });

  it('behaves on MySQL as the API promises', async () => {
    // Unscheduled tasks sort last, and search is case-insensitive with wildcards taken literally.
    for (const task of [{ title: 'Zeta 100%' }, { title: 'zeta later', date: '2027-03-02' }, { title: 'zeta soon', date: '2027-03-01' }]) {
      await api().post('/api/v1/tasks').set(as(carol)).send(task).expect(201);
    }
    const found = (await api().get('/api/v1/tasks?search=ZETA').set(as(carol)).expect(200)).body;
    expect(found.map((t: { title: string }) => t.title)).toEqual(['zeta soon', 'zeta later', 'Zeta 100%']);
    expect((await api().get('/api/v1/tasks?search=0%25').set(as(carol))).body).toHaveLength(1);
    expect((await api().get('/api/v1/tasks?search=z_ta').set(as(carol))).body).toHaveLength(0);

    // Array columns get their defaults, times are UTC, and names differing in case stay distinct.
    const before = Date.now();
    const { body: habit } = await api().post('/api/v1/habits').set(as(carol)).send({ title: 'Walk', startDate: '2027-03-01' }).expect(201);
    expect(habit.days).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(Math.abs(Date.parse(habit.createdAt) - before)).toBeLessThan(60_000);
    expect((await api().get('/api/v1/settings').set(as(carol))).body.focusAllowedApps).toEqual([]);
    await api().post('/api/v1/task-categories').set(as(carol)).send({ name: 'Work' }).expect(201);
    await api().post('/api/v1/task-categories').set(as(carol)).send({ name: 'work' }).expect(201);
    await api().post('/api/v1/task-categories').set(as(carol)).send({ name: 'Work' }).expect(409);

    // Reusing another user's record id on an upsert must not touch their record.
    const mine = { platform: 'ANDROID', appIdentifier: 'com.example.mine', displayName: 'Mine' };
    const { body: victim } = await api().put('/api/v1/applications').set(as(alice)).send(mine).expect(200);
    await api().put('/api/v1/applications').set(as(carol))
      .send({ ...mine, id: victim.id, appIdentifier: 'com.example.other', displayName: 'Stolen' }).expect(409);
    const apps = (await api().get('/api/v1/applications').set(as(alice))).body;
    expect(apps.find((a: { id: string }) => a.id === victim.id).displayName).toBe('Mine');

    // Concurrent changes never share a sync version.
    const sync = app.get(SyncService);
    const owner = victim.userId as string;
    const versions = await Promise.all(Array.from({ length: 8 }, () => sync.bump(owner)));
    expect(new Set(versions).size).toBe(8);
  });

  it('connects a child to a parent only after approval', async () => {
    const join = async (email: string, role: string, installationId: string) => {
      const res = await api().post('/api/v1/auth/register')
        .send({ email, password, name: role, role, device: { ...device, installationId } }).expect(201);
      expect(res.body.user.role).toBe(role);
      return res.body as { accessToken: string };
    };
    const parent = await join(emails[3], 'PARENT', `parent-${stamp}`);
    const child = await join(emails[4], 'CHILD', `child-${stamp}`);

    await api().get('/api/v1/families/me').set(as(child)).expect(403);
    await api().post('/api/v1/pairing/codes').set(as(child)).expect(403);
    await api().get('/api/v1/pairing/status').set(as(parent)).expect(403);

    const { body: invite } = await api().post('/api/v1/pairing/codes').set(as(parent)).expect(201);
    const typed = `${invite.code.slice(0, 4)}-${invite.code.slice(4)}`.toLowerCase();
    const { body: waiting } = await api().post('/api/v1/pairing/requests').set(as(child)).send({ code: typed }).expect(201);
    expect(waiting.status).toBe('PENDING');
    await api().post('/api/v1/pairing/requests').set(as(child)).send({ code: invite.code }).expect(404);
    expect((await api().get('/api/v1/families/me').set(as(parent)).expect(200)).body.children).toEqual([]);

    const { body: requests } = await api().get('/api/v1/pairing/requests').set(as(parent)).expect(200);
    expect(requests).toHaveLength(1);
    // Another parent can neither see nor approve it.
    await api().post(`/api/v1/pairing/requests/${requests[0].id}/approve`).set(as(alice)).expect(404);
    const { body: family } = await api().post(`/api/v1/pairing/requests/${requests[0].id}/approve`).set(as(parent)).expect(200);
    expect(family.children).toEqual([expect.objectContaining({ email: emails[4], device: expect.objectContaining({ name: 'Test phone' }) })]);
    expect((await api().get('/api/v1/pairing/status').set(as(child))).body).toMatchObject({ status: 'CONNECTED', parentName: 'PARENT' });

    // The child's phone reports its apps; the parent restricts them; the rules reach the child.
    const childId = family.children[0].id as string;
    const control = `/api/v1/restrictions/children/${childId}`;
    const apps = [{ appIdentifier: 'com.video', displayName: 'Video' }, { appIdentifier: 'com.game', displayName: 'Game', category: 'Games' }];
    await api().put('/api/v1/restrictions/apps').set(as(child)).send({ apps }).expect(200);
    await api().get(control).set(as(alice)).expect(404);
    await api().get(control).set(as(child)).expect(403);
    await api().put(`${control}/rules`).set(as(parent)).send({ appIdentifier: 'com.none', blocked: true }).expect(404);
    await api().put(`${control}/rules`).set(as(parent)).send({ appIdentifier: 'com.game', blocked: true }).expect(200);
    const { body: video } = await api().put(`${control}/rules`).set(as(parent))
      .send({ appIdentifier: 'com.video', dailyMinutes: 45, dayOverrides: { '5': 90 }, blockWindows: [{ days: [1], start: '21:00', end: '07:00' }] })
      .expect(200);
    await api().put(`${control}/rules`).set(as(parent)).send({ appIdentifier: '*', dailyMinutes: 180 }).expect(200);
    await api().put(`${control}/rules`).set(as(parent)).send({ appIdentifier: 'com.video', dailyMinutes: 30 }).expect(200);
    const snapshot = async () => (await api().get('/api/v1/sync/snapshot').set(as(child)).expect(200)).body.data;
    const received = (await snapshot()).restrictions;
    expect(received).toHaveLength(3);
    expect(received.find((r: { appIdentifier: string }) => r.appIdentifier === 'com.video'))
      .toMatchObject({ id: video.id, appName: 'Video', dailyMinutes: 30, dayOverrides: null, blockWindows: null });
    // Nothing the child can call changes them.
    await api().delete(`/api/v1/limits/${video.id}`).set(as(child)).expect(404);
    await api().delete(`${control}/rules/${video.id}`).set(as(child)).expect(403);
    await api().delete(`${control}/rules/${video.id}`).set(as(parent)).expect(204);
    expect((await api().get(control).set(as(parent)).expect(200)).body.apps).toHaveLength(2);
    expect((await snapshot()).restrictions).toHaveLength(2);
    await api().post(`/api/v1/pairing/requests/${requests[0].id}/approve`).set(as(parent)).expect(404);

    // The parent assigns a task; the child may finish it but not change or drop it.
    const assigned = `/api/v1/child-tasks/${childId}`;
    await api().post(assigned).set(as(alice)).send({ title: 'x', date: '2026-01-01' }).expect(404);
    await api().post(assigned).set(as(parent)).send({ title: 'No date' }).expect(400);
    await api().post(assigned).set(as(parent)).send({ title: 'x', date: '2026-01-01', categoryId: childId }).expect(400);
    const { body: homework } = await api().post(assigned).set(as(parent))
      .send({ title: 'Homework', description: 'Page 4', date: new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10), dueTime: '18:00', priority: 'HIGH', reminders: [{ offsetMinutes: 15, isAlarm: true }] })
      .expect(201);
    expect((await snapshot()).tasks).toEqual([expect.objectContaining({ id: homework.id, assignedMemberId: expect.any(String) })]);
    await api().patch(`/api/v1/tasks/${homework.id}`).set(as(child)).send({ title: 'Nothing' }).expect(403);
    await api().delete(`/api/v1/tasks/${homework.id}`).set(as(child)).expect(403);
    await api().post(`/api/v1/tasks/${homework.id}/postpone`).set(as(child)).send({ date: '2027-01-01' }).expect(403);
    const progress = async () => (await api().get(assigned).set(as(parent)).expect(200)).body;
    expect((await progress()).summary).toEqual({ completed: 0, pending: 0, overdue: 1, percentage: 0 });
    await api().patch(`${assigned}/${homework.id}`).set(as(parent)).send({ title: 'Maths homework' }).expect(200);

    // Alarms: one now, one later that repeats while the task is open.
    const alarms = `/api/v1/alarms/children/${childId}`;
    await api().post(alarms).set(as(child)).send({ title: 'x' }).expect(403);
    await api().post(alarms).set(as(alice)).send({ title: 'x' }).expect(404);
    const { body: now } = await api().post(alarms).set(as(parent)).send({ title: 'Now please', taskId: homework.id }).expect(201);
    expect(now).toMatchObject({ sendCount: 1, nextAt: null, received: false, completedAfter: false, taskTitle: 'Maths homework' });
    const fireAt = new Date(Date.now() + 3_600_000).toISOString();
    const { body: later } = await api().post(alarms).set(as(parent)).send({ title: 'Later', taskId: homework.id, fireAt, repeatMinutes: 10, repeats: 2 }).expect(201);
    expect(later).toMatchObject({ sendCount: 0, maxSends: 3 });
    const ringing = (await snapshot()).alarms as { id: string; body: string }[];
    expect(ringing.map((a) => a.id).sort()).toEqual([now.id, later.id].sort());
    expect(ringing[0].body).toContain('Page 4');
    await api().post(`/api/v1/alarms/${now.id}/received`).set(as(child)).send({ send: 0 }).expect(204);
    expect((await snapshot()).alarms).toHaveLength(1);
    await api().post(`/api/v1/tasks/${homework.id}/complete`).set(as(child)).send({}).expect(200);
    const rung = (await api().get(alarms).set(as(parent)).expect(200)).body as { id: string }[];
    expect(rung.find((a) => a.id === now.id)).toMatchObject({ received: true, completedAfter: true });
    expect((await progress()).summary).toEqual({ completed: 1, pending: 0, overdue: 0, percentage: 100 });
    const inbox = (await api().get('/api/v1/notifications').set(as(parent)).expect(200)).body.items as { body: string }[];
    expect(inbox.some((n) => n.body.includes('Maths homework'))).toBe(true);
    const { body: again } = await api().post(`${alarms}/${now.id}/resend`).set(as(parent)).expect(200);
    expect(again).toMatchObject({ sendCount: 2, received: false });

    // The dashboard and reports read what the connected phone uploaded.
    const today = new Date().toISOString().slice(0, 10);
    const { body: me } = await api().get('/api/v1/devices').set(as(child)).expect(200);
    await api().post('/api/v1/usage/batch').set(as(child))
      .send({ deviceId: me[0].id, records: [{ appIdentifier: 'com.video', appName: 'Video', localDate: today, durationSec: 2400, launchCount: 4 }] })
      .expect(200);
    const { body: board } = await api().get('/api/v1/child-reports/dashboard').set(as(parent)).expect(200);
    expect(board.children).toEqual([expect.objectContaining({
      id: childId, screenSec: 2400, tasks: expect.objectContaining({ completed: 1 }),
      topApps: [expect.objectContaining({ appName: 'Video', launches: 4 })],
      restrictions: expect.arrayContaining([expect.objectContaining({ appIdentifier: '*', usedMinutes: 40, remainingMinutes: 140 })]),
    })]);
    expect((await api().get('/api/v1/child-reports/dashboard').set(as(alice)).expect(200)).body.children).toEqual([]);
    await api().get('/api/v1/child-reports/dashboard').set(as(child)).expect(403);
    const week = `/api/v1/child-reports/${childId}?from=${new Date(Date.now() - 6 * 86_400_000).toISOString().slice(0, 10)}&to=${today}`;
    await api().get(week).set(as(alice)).expect(404);
    const { body: report } = await api().get(week).set(as(parent)).expect(200);
    expect(report.days).toHaveLength(7);
    expect(report.totals).toMatchObject({ screenSec: 2400, alarmsSent: 1 });
    expect(report.apps[0]).toMatchObject({ appIdentifier: 'com.video', launches: 4 });

    // Live viewing: nothing is shared until the child agrees, and the parent can only receive.
    const ask = `/api/v1/monitoring/children/${childId}`;
    await api().post(ask).set(as(child)).send({ kind: 'SCREEN' }).expect(403);
    await api().post(ask).set(as(alice)).send({ kind: 'SCREEN' }).expect(404);
    await api().post(ask).set(as(parent)).send({ kind: 'RECORD' }).expect(400);
    const { body: live } = await api().post(ask).set(as(parent)).send({ kind: 'CAMERA' }).expect(201);
    const room = `/api/v1/monitoring/sessions/${live.id}`;
    expect((await api().get('/api/v1/monitoring/pending').set(as(child)).expect(200)).body.session).toMatchObject({ status: 'REQUESTED', kind: 'CAMERA' });
    await api().post(`${room}/signals`).set(as(child)).send({ type: 'offer', sdp: 'o' }).expect(409);
    await api().get(room).set(as(alice)).expect(404);
    await api().post(`${room}/accept`).set(as(child)).expect(200);
    await api().post(`${room}/signals`).set(as(child)).send({ type: 'offer', sdp: 'o' }).expect(204);
    await api().post(`${room}/signals`).set(as(child)).send({ type: 'candidate', candidate: { candidate: 'c', sdpMid: '0', sdpMLineIndex: 0 } }).expect(204);
    await api().post(`${room}/signals`).set(as(child)).send({ type: 'candidate' }).expect(400);
    expect((await api().get(`${room}?after=1`).set(as(parent)).expect(200)).body.signals).toEqual([
      { seq: 2, from: 'CHILD', type: 'candidate', candidate: { candidate: 'c', sdpMid: '0', sdpMLineIndex: 0 } },
    ]);
    await api().post(`${room}/signals`).set(as(parent)).send({ type: 'answer', sdp: 'v=0\r\nm=audio 9 RTP 111\r\na=sendrecv\r\n' }).expect(400);
    await api().post(`${room}/camera`).set(as(parent)).send({ facing: 'back' }).expect(200);
    await api().post(`${room}/end`).set(as(child)).expect(204);
    expect((await api().get(room).set(as(parent)).expect(200)).body).toMatchObject({ status: 'ENDED', reason: 'child', facing: 'back' });

    await api().delete(`/api/v1/families/me/children/${family.children[0].id}`).set(as(parent)).expect(204);
    expect((await api().get('/api/v1/pairing/status').set(as(child))).body).toEqual({ status: 'NONE' });
    // Disconnecting takes the rules and alarms with it, and leaves the tasks as the child's own.
    const after = await snapshot();
    expect(after.restrictions).toEqual([]);
    expect(after.alarms).toEqual([]);
    expect(after.tasks).toEqual([expect.objectContaining({ id: homework.id, assignedMemberId: null })]);
    await api().delete(`/api/v1/tasks/${homework.id}`).set(as(child)).expect(204);
  });

  it('signs a removed device out immediately', async () => {
    await api().delete(`/api/v1/devices/${alice.deviceId}`).set(as(alice)).expect(204);
    await api().get('/api/v1/users/me').set(as(alice)).expect(401);
  });
});
