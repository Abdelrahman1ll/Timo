import { fireEvent, screen } from '@testing-library/react-native';
import { makeHabit, renderWithApp } from '../../../shared/testing/app';
import { HabitCard } from '../HabitCard';

describe('HabitCard', () => {
  it('logs progress', async () => {
    const onLog = jest.fn();
    const progress = { count: 0, target: 1, done: false, scheduledToday: true, currentStreak: 0, bestStreak: 0 };
    await renderWithApp(<HabitCard entry={{ habit: makeHabit(), progress, today: 0, history: [] }} onLog={onLog} onEdit={jest.fn()} />);
    await fireEvent.press(screen.getByTestId('log-Read'));
    expect(onLog).toHaveBeenCalledWith(1);
    expect(screen.queryByTestId('undo-Read')).toBeNull();
  });
});
