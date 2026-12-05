import { act } from '@testing-library/react-native';
import { makeApp, makeLimit, queued, renderLogic, signedInStore } from '../../../shared/testing/app';
import { toForm } from '../logic/limitForm';
import { useApps } from '../logic/useApps';

// Jest runs the iOS flavour of React Native, so controlled apps are iOS ones.
describe('useApps', () => {
  it('saves an app together with its limit', async () => {
    const store = signedInStore();
    const { result } = await renderLogic(useApps, store);
    await act(async () => result.current.save({ kind: 'app', app: makeApp(), isNew: true }, toForm(), []));
    expect(queued(store).map((op) => op.type)).toEqual(['app.save', 'limit.save']);
    expect(result.current.controlled).toHaveLength(1);
  });

  it('drops the limit when it is switched off', async () => {
    const store = signedInStore({ applications: [makeApp()], limits: [makeLimit()] });
    const { result } = await renderLogic(useApps, store);
    await act(async () => result.current.save({ kind: 'app', app: makeApp(), isNew: false }, null, []));
    expect(queued(store)).toContainEqual({ type: 'limit.delete', id: 'limit-1' });
  });
});
