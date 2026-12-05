import { act } from '@testing-library/react-native';
import { renderLogic } from '../../../shared/testing/app';
import { useLiveView } from '../logic/useLiveView';

describe('useLiveView', () => {
  it('reports a request that could not be made', async () => {
    const { result } = await renderLogic(useLiveView);
    await act(() => result.current.start('SCREEN'));
    expect(result.current).toMatchObject({ phase: 'idle', busy: false });
    expect(result.current.failure).toBeTruthy();
  });
});
