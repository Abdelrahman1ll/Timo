import { act } from '@testing-library/react-native';
import { makeApp, makeLimit, queued, renderLogic, signedInStore } from '../../../shared/testing/app';
import { toForm } from '../logic/limitForm';
import { useApps } from '../logic/useApps';

const accepted = () => new Response(null, { status: 204 });

// Jest runs the iOS flavour of React Native, so controlled apps are iOS ones.
describe('useApps', () => {
  beforeEach(() => {
    jest.mocked(global.fetch).mockReset().mockImplementation(async () => accepted());
  });

  it('saves an app together with its limit', async () => {
    const store = signedInStore();
    const { result } = await renderLogic(useApps, store);
    const target = { kind: 'app' as const, app: makeApp(), isNew: true };
    await act(async () => result.current.open(target));
    await act(async () => result.current.save(target, toForm(), []));
    expect(queued(store)).toEqual([]);
    expect(store.getState().data.completed.map((entry) => entry.op.type)).toEqual(['app.save', 'limit.save']);
    expect(result.current.controlled).toHaveLength(1);
  });

  it('drops the limit when it is switched off', async () => {
    const store = signedInStore({ applications: [makeApp()], limits: [makeLimit()] });
    const { result } = await renderLogic(useApps, store);
    const target = { kind: 'app' as const, app: makeApp(), isNew: false };
    await act(async () => result.current.open(target));
    await act(async () => result.current.save(target, null, []));
    expect(queued(store)).toEqual([]);
    expect(store.getState().data.snapshot.limits).toEqual([]);
  });

  it('keeps target settings open after a limit error and retries only the unfinished operation', async () => {
    jest.mocked(global.fetch)
      .mockReset()
      .mockResolvedValueOnce(new Response(null, { status: 204 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ message: 'Invalid limit' }), { status: 400 }))
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    const store = signedInStore();
    const { result } = await renderLogic(useApps, store);
    const target = { kind: 'app' as const, app: makeApp(), isNew: true };
    await act(async () => result.current.open(target));

    await act(async () => expect(await result.current.save(target, toForm(), [])).toBe(false));
    expect(result.current.target).not.toBeNull();
    expect(result.current.failure).toBe('Invalid limit');
    expect(store.getState().data.snapshot.applications).toHaveLength(1);

    await act(async () => expect(await result.current.save(target, toForm(), [])).toBe(true));
    expect(result.current.target).toBeNull();
    expect(jest.mocked(global.fetch)).toHaveBeenCalledTimes(3);
    expect(store.getState().data.snapshot.limits).toHaveLength(1);
  });
});
