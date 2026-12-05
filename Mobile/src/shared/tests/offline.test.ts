import { errorMessage } from '../api/baseQuery';
import { flushOutbox } from '../offline/flush';
import { applyOp } from '../offline/ops';
import { toRequest } from '../offline/requests';
import { tokenStore } from '../services/secureStorage';
import { dataActions, emptySnapshot, selectView } from '../store/data';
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
