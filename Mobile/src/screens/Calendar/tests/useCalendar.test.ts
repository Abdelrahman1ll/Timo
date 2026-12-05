import { act } from '@testing-library/react-native';
import { addMonths, toLocalDate } from '../../../shared/domain/dates';
import { makeTask, renderLogic, signedInStore } from '../../../shared/testing/app';
import { useCalendar } from '../logic/useCalendar';

const today = toLocalDate(new Date());

describe('useCalendar', () => {
  it('counts tasks per day and moves between months', async () => {
    const { result } = await renderLogic(useCalendar, signedInStore({ tasks: [makeTask({ date: today })] }));
    expect(result.current.days.find((d) => d.date === today)?.count).toBe(1);
    expect(result.current.items).toHaveLength(1);
    await act(async () => result.current.shift(1));
    expect(result.current.month).toBe(addMonths(today.slice(0, 7), 1));
    expect(result.current.selected.endsWith('-01')).toBe(true);
  });
});
