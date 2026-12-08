import * as Notifications from 'expo-notifications';
import { errorMessage } from '../api/baseQuery';
import { confirmRing, showMissedAlarms } from '../notifications/alarms';
import { flushOutbox } from '../offline/flush';
import { applyOp } from '../offline/ops';
import { toRequest } from '../offline/requests';
import { tokenStore } from '../services/secureStorage';
import { dataActions, emptySnapshot, selectView } from '../store/data';
import { sessionActions } from '../store/session';
import { store as appStore } from '../store/store';
import { makeTask, signedInStore } from '../testing/app';

const reply = (status: number, body: object = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const remove = { type: 'task.delete' as const, id: 'task-1' };

function storeWithChange() {
  const store = signedInStore({ tasks: [makeTask()] });
  store.dispatch(dataActions.enqueued({ key: 'k', op: remove }));
  return store;
}

describe('offline changes', () => {
  it('are visible before the server has them', () => {
    expect(selectView(storeWithChange().getState()).tasks).toEqual([]);
  });

  it('map to idempotent requests', () => {
    expect(toRequest(remove)).toEqual({ method: 'DELETE', url: '/tasks/task-1' });
    expect(toRequest({ type: 'habit.record', id: 'h', date: '2026-12-05', count: 2 })).toMatchObject({ method: 'PUT' });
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
