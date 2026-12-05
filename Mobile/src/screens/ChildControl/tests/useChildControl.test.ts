import { act } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { renderLogic } from '../../../shared/testing/app';
import { toDraft } from '../logic/draft';
import { useChildControl } from '../logic/useChildControl';
import en from '../locales/en';

describe('useChildControl', () => {
  beforeEach(() => jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'c1' }));
  afterEach(() => jest.mocked(useLocalSearchParams).mockReturnValue({}));

  it('keeps the editor open and explains when a rule restricts nothing', async () => {
    const { result } = await renderLogic(useChildControl);
    await act(async () => result.current.open({ appIdentifier: 'a', name: 'A', rule: null }));
    const draft = toDraft(null);
    await act(async () => result.current.save({ blocked: false, form: { ...draft.form, limited: false } }));
    expect(result.current.failure).toBe(en.needRule);
    expect(result.current.target).not.toBeNull();
  });

  it('opens the tasks and alarms of the same child', async () => {
    const { result } = await renderLogic(useChildControl);
    await act(async () => result.current.openTasks());
    expect(router.push).toHaveBeenCalledWith({ pathname: '/child-tasks', params: { id: 'c1' } });
  });

  it('reports a block the server never received', async () => {
    const { result } = await renderLogic(useChildControl);
    await act(async () => result.current.toggleBlock('a', null));
    expect(result.current.failure).toBeTruthy();
  });
});
