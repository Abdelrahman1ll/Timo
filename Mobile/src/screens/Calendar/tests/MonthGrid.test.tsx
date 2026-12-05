import { fireEvent, screen } from '@testing-library/react-native';
import { monthGrid } from '../../../shared/domain/dates';
import { renderWithApp } from '../../../shared/testing/app';
import { MonthGrid } from '../MonthGrid';

describe('MonthGrid', () => {
  it('reports the chosen day', async () => {
    const onSelect = jest.fn();
    const days = monthGrid('2026-12', 1).map((date) => ({ date, inMonth: date.startsWith('2026-12'), count: 0 }));
    await renderWithApp(<MonthGrid days={days} selected="2026-12-05" today="2026-12-05" onSelect={onSelect} />);
    await fireEvent.press(screen.getByTestId('day-2026-12-20'));
    expect(onSelect).toHaveBeenCalledWith('2026-12-20');
  });
});
