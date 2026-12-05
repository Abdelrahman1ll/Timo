import { act } from '@testing-library/react-native';
import { addDays, toLocalDate } from '../../../shared/domain/dates';
import { renderLogic } from '../../../shared/testing/app';
import { useChildReport } from '../logic/useChildReport';

describe('useChildReport', () => {
  it('starts on this week and returns to the present when the period changes', async () => {
    const today = toLocalDate(new Date());
    const { result } = await renderLogic(useChildReport);
    expect(result.current.range).toEqual({ from: addDays(today, -6), to: today });
    await act(async () => result.current.previous());
    expect(result.current.canGoForward).toBe(true);
    await act(async () => result.current.setPeriod('day'));
    expect(result.current.range).toEqual({ from: today, to: today });
  });
});
