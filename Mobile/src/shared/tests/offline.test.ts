import * as Notifications from 'expo-notifications';
import { act } from '@testing-library/react-native';
import { errorMessage } from '../api/baseQuery';
import { confirmRing, showMissedAlarms } from '../notifications/alarms';
import { ensureChannels } from '../notifications/scheduler';
import { flushOutbox } from '../offline/flush';
import { applyOp } from '../offline/ops';
import { toRequest } from '../offline/requests';
import { tokenStore } from '../services/secureStorage';
import { dataActions, emptySnapshot, selectView } from '../store/data';
import { sessionActions } from '../store/session';
import { store as appStore } from '../store/store';
import { makeTask, renderLogic, signedInStore } from '../testing/app';
import { useFormCommit } from '../store/hooks';

const reply = (status: number, body: object = {}) =>
  new Response(status === 204 ? null : JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const remove = { type: 'task.delete' as const, id: 'task-1' };

function storeWithChange() {
  const store = signedInStore({ tasks: [makeTask()] });
  store.dispatch(dataActions.enqueued({ key: 'k', op: remove }));
  return store;
}

describe('offline changes', () => {
  beforeEach(() => {
    jest.mocked(global.fetch).mockReset().mockImplementation(async () => {
      throw new TypeError('Network request failed');
    });
  });

  it('are visible before the server has them', () => {
    expect(selectView(storeWithChange().getState()).tasks).toEqual([]);
  });

  describe('form submissions', () => {
    it('keeps a rejected operation retryable without duplicating its create', async () => {
      await tokenStore.set({ accessToken: 'a', refreshToken: 'r' });
      jest.mocked(global.fetch)
        .mockReset()
        .mockResolvedValueOnce(reply(400, { message: 'Invalid task schedule' }))
        .mockResolvedValueOnce(reply(204));
      const store = signedInStore();
      const { result } = await renderLogic(useFormCommit, store);
      const operation = {
        key: 'task-form-1',
        op: { type: 'task.save' as const, task: { ...makeTask({ id: 'task-form-1' }), date: '2026-12-08', dueDate: '2026-12-09', startTime: '22:00', dueTime: '04:00' }, isNew: true },
      };

      let first: boolean | undefined;
      await act(async () => {
        first = await result.current.submit([operation]);
      });
      expect(first).toBe(false);
      expect(result.current.failure).toBe('Invalid task schedule');
      expect(store.getState().data.outbox).toHaveLength(0);
      expect(store.getState().data.rejectedOps).toEqual([{ key: operation.key, message: 'Invalid task schedule' }]);

      let retry: boolean | undefined;
      await act(async () => {
        retry = await result.current.submit([operation]);
      });
      expect(retry).toBe(true);
      expect(store.getState().data.outbox).toHaveLength(0);
      expect(store.getState().data.rejected).toEqual([]);
      expect(store.getState().data.rejectedOps).toEqual([]);
      expect(store.getState().data.snapshot.tasks[0]).toMatchObject({
        id: 'task-form-1',
        date: '2026-12-08',
        dueDate: '2026-12-09',
        startTime: '22:00',
        dueTime: '04:00',
      });
      expect(global.fetch).toHaveBeenCalledTimes(2);
    });
  });

  it('map to idempotent requests', () => {
    expect(toRequest(remove)).toEqual({ method: 'DELETE', url: '/tasks/task-1' });
    expect(toRequest({ type: 'task.postpone', id: 'task-1', occurrenceDate: '2026-12-08', date: '2026-12-09', copyId: 'copy-id' })).toEqual({
      method: 'POST',
      url: '/tasks/task-1/postpone',
      body: { id: 'copy-id', date: '2026-12-09', occurrenceDate: '2026-12-08' },
    });
    expect(toRequest({ type: 'habit.record', id: 'h', date: '2026-12-05', count: 2 })).toMatchObject({ method: 'PUT' });
    expect(toRequest({
      type: 'usage.upload',
      deviceId: 'd1',
      records: [{ appIdentifier: 'com.example.app', appName: 'Example', localDate: '2026-12-09', durationSec: 60 }],
    })).toEqual({
      method: 'POST',
      url: '/usage/batch',
      body: {
        deviceId: 'd1',
        records: [{ appIdentifier: 'com.example.app', appName: 'Example', localDate: '2026-12-09', durationSec: 60 }],
      },
    });
  });

  it('sends only API-owned task fields when editing a task from a server snapshot', () => {
    const task = Object.assign(makeTask(), {
      userId: 'server-user',
      createdAt: '2026-12-01T10:00:00.000Z',
      updatedAt: '2026-12-02T10:00:00.000Z',
    });
    const request = toRequest({ type: 'task.save', task, isNew: false });

    expect(request).toMatchObject({ method: 'PATCH', url: `/tasks/${task.id}` });
    expect(request.body).toEqual({
      title: task.title,
      description: task.description,
      notes: task.notes,
      date: task.date,
      dueDate: task.dueDate,
      startTime: task.startTime,
      dueTime: task.dueTime,
      priority: task.priority,
      categoryId: task.categoryId,
      afterTaskId: null,
      recurrence: task.recurrence,
      recurrenceDays: task.recurrenceDays,
      recurrenceEnd: task.recurrenceEnd,
      reminders: task.reminders.map(({ offsetMinutes, isAlarm }) => ({ offsetMinutes, isAlarm })),
    });
  });

  it('sends local task date and 24-hour times unchanged', () => {
    const task = makeTask({
      date: '2026-12-09',
      startTime: '00:20',
      dueDate: '2026-12-09',
      dueTime: '04:30',
    });
    expect(toRequest({ type: 'task.save', task, isNew: true }).body).toMatchObject({
      date: '2026-12-09',
      startTime: '00:20',
      dueDate: '2026-12-09',
      dueTime: '04:30',
    });
  });

  it('apply an exception only once', () => {
    const op = { type: 'limit.exception' as const, limitId: 'l', exception: { clientId: 'c', grantedAt: '', expiresAt: '', localDate: '' } };
    const limit = { id: 'l', exceptions: [] } as never;
    const twice = applyOp(applyOp({ ...emptySnapshot, limits: [limit] }, op), op);
    expect(twice.limits[0].exceptions).toHaveLength(1);
  });

  it('moves a postponed task while preserving its multi-day duration', () => {
    const task = makeTask({ date: '2026-12-08', dueDate: '2026-12-10', startTime: '22:00', dueTime: '04:00' });
    const moved = applyOp({ ...emptySnapshot, tasks: [task] }, {
      type: 'task.postpone',
      id: task.id,
      occurrenceDate: '2026-12-08',
      date: '2026-12-09',
      copyId: 'copy',
    });
    expect(moved.tasks[0]).toMatchObject({ date: '2026-12-09', dueDate: '2026-12-11' });
  });

  it('stay queued without a connection', async () => {
    const store = storeWithChange();
    await expect(store.dispatch(flushOutbox())).resolves.toBe(false);
    expect(store.getState().data.outbox).toHaveLength(1);
  });

  it('are dropped and reported when the server refuses them', async () => {
    await tokenStore.set({ accessToken: 'a', refreshToken: 'r' });
    jest.mocked(global.fetch).mockResolvedValueOnce(reply(400, { message: ['bad date'] }));
    const store = storeWithChange();
    await expect(store.dispatch(flushOutbox())).resolves.toBe(true);
    expect(store.getState().data.rejected).toEqual(['bad date']);
  });

  it('sign out when the refresh token is no longer valid', async () => {
    await tokenStore.set({ accessToken: 'a', refreshToken: 'r' });
    jest.mocked(global.fetch).mockResolvedValueOnce(reply(401)).mockResolvedValueOnce(reply(401));
    const store = storeWithChange();
    await store.dispatch(flushOutbox());
    expect(store.getState().session.status).toBe('signedOut');
    expect(await tokenStore.get()).toBeNull();
  });

  it('reads server messages', () => {
    expect(errorMessage({ data: { message: ['a', 'b'] } })).toBe('a\nb');
    expect(errorMessage(undefined)).toBeNull();
  });
});

describe('a parent\u2019s alarm on the child\u2019s phone', () => {
  const alarm = { id: 'a1', taskId: null, title: 'Dinner', body: 'Come', nextAt: null, repeatMinutes: null, maxSends: 1, sendCount: 1, receivedSends: 0 };
  const confirmations = () => jest.mocked(global.fetch).mock.calls.filter(([request]) => (request as Request).url.endsWith('/alarms/a1/received'));

  beforeEach(async () => {
    await tokenStore.set({ accessToken: 'a', refreshToken: 'r' });
    const user = { id: 'c1', role: 'CHILD' } as Parameters<typeof sessionActions.signedIn>[0]['user'];
    appStore.dispatch(sessionActions.signedIn({ user, deviceId: 'd1' }));
    jest.mocked(global.fetch).mockReset().mockImplementation(async () => reply(200));
    jest.mocked(Notifications.scheduleNotificationAsync).mockClear();
  });

  it('is shown once and confirmed when it arrived while away', async () => {
    await showMissedAlarms([alarm]);
    await showMissedAlarms([alarm]);
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledWith(expect.objectContaining({ identifier: 'plan:alarm:a1:0' }));
    expect(confirmations()).toHaveLength(1);
  });

  it('is neither shown nor confirmed without permission to notify', async () => {
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValueOnce({ granted: false, canAskAgain: false } as never);
    await showMissedAlarms([{ ...alarm, id: 'a2' }]);
    expect(Notifications.scheduleNotificationAsync).not.toHaveBeenCalled();
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('ignores anything that is not a ring', async () => {
    await confirmRing('task:r:2026-12-05');
    expect(global.fetch).not.toHaveBeenCalled();
  });
});

describe('notification sounds', () => {
  it('rings even with the voice chosen, and rings alarms at alarm volume', async () => {
    jest.replaceProperty(require('react-native').Platform, 'OS', 'android');
    await ensureChannels({ soundEnabled: true, vibrationEnabled: true });
    expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith(
      'reminders-s1v1-voice-loud',
      expect.objectContaining({ sound: 'timo_chime.wav' }),
    );
    expect(Notifications.setNotificationChannelAsync).toHaveBeenCalledWith(
      'alarms-s1v1-voice-loud',
      expect.objectContaining({ sound: 'timo_alarm.wav', audioAttributes: expect.objectContaining({ usage: 4 }) }),
    );
  });
});

describe('tasks that wait for another', () => {
  const parent = makeTask({ id: 'p', date: '2026-12-09' });
  const child = makeTask({ id: 'c', afterTaskId: 'p' });
  const start = { ...emptySnapshot, tasks: [parent, child] };

  it('brings the waiting task onto the day its task is finished', () => {
    const done = applyOp(start, { type: 'task.complete', id: 'p', date: '2026-12-11', completed: true });
    expect(done.tasks.find((t) => t.id === 'c')).toMatchObject({ afterTaskId: null, date: '2026-12-11' });
    expect(done.tasks.find((t) => t.id === 'p')?.completedAt).not.toBeNull();
  });

  it('keeps waiting when the task is reopened or finished again', () => {
    const done = applyOp(start, { type: 'task.complete', id: 'p', date: '2026-12-11', completed: true });
    const later = applyOp(done, { type: 'task.complete', id: 'p', date: '2026-12-12', completed: true });
    expect(later.tasks.find((t) => t.id === 'c')?.date).toBe('2026-12-11');
    expect(applyOp(start, { type: 'task.complete', id: 'p', date: '2026-12-11', completed: false }).tasks[1].afterTaskId).toBe('p');
  });

  it('sends the task it waits for to the server', () => {
    const request = toRequest({ type: 'task.save', isNew: true, task: { ...makeTask({ id: 'n' }), afterTaskId: 'p' } });
    expect(request.body).toMatchObject({ afterTaskId: 'p' });
  });
});
