import { act } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderLogic } from '../../../shared/testing/app';
import { useDashboard } from '../logic/useDashboard';

describe('useDashboard', () => {
  it('opens the pages of one child', async () => {
    const { result } = await renderLogic(useDashboard);
    await act(async () => result.current.open('/child-report', 'c1'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/child-report', params: { id: 'c1' } });
  });
});
