import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';
import { DataSource, In } from 'typeorm';
import { Notification } from '../src/modules/notifications/entities/notification.entity';
import { ReminderDispatcher } from '../src/modules/reminders/helpers/reminder-dispatcher.service';
import { User } from '../src/modules/users/entities/user.entity';

describe('Timo API', () => {
  let app: INestApplication;
  const stamp = Date.now();
  const password = `test-${stamp}-Aa1`;
  const emails = [`a-${stamp}@example.test`, `b-${stamp}@example.test`];
  const device = { installationId: `install-${stamp}`, name: 'Test phone', platform: 'ANDROID' };
  const api = () => request(app.getHttpServer());

  const register = async (email: string) => {
    const res = await api().post('/api/v1/auth/register').send({ email, password, name: 'T', timezone: 'Africa/Cairo', device });
    expect(res.status).toBe(201);
    return res.body as { accessToken: string; refreshToken: string; deviceId: string };
  };

  let alice: Awaited<ReturnType<typeof register>>;
  let bob: Awaited<ReturnType<typeof register>>;
  const as = (who: { accessToken: string }) => ({ Authorization: `Bearer ${who.accessToken}` });

  beforeAll(async () => {
    const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.init();
    alice = await register(emails[0]);
    bob = await register(emails[1]);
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

  it('signs a removed device out immediately', async () => {
    await api().delete(`/api/v1/devices/${alice.deviceId}`).set(as(alice)).expect(204);
    await api().get('/api/v1/users/me').set(as(alice)).expect(401);
  });
});
