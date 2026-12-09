import { act } from '@testing-library/react-native';
import { addDays, addMonths, toLocalDate } from '../../../shared/domain/dates';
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

  it('clears selected tasks when changing the calendar date scope', async () => {
    const { result } = await renderLogic(useCalendar, signedInStore({ tasks: [makeTask({ date: today })] }));
    await act(async () => result.current.toggleSelection('task-1'));
    expect(result.current.selectedIds.has('task-1')).toBe(true);

    await act(async () => result.current.select(addDays(today, 1)));
    expect(result.current.selectedIds.size).toBe(0);
  });
});
