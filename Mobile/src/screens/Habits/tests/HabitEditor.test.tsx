import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { HabitEditor } from '../HabitEditor';
import { emptyHabit } from '../logic/useHabits';

describe('HabitEditor', () => {
  it('saves a weekly habit', async () => {
    const onSave = jest.fn();
    await renderWithApp(<HabitEditor initial={emptyHabit('h', '2026-12-05')} isNew onSave={onSave} onDelete={jest.fn()} />);
    await fireEvent.changeText(screen.getByTestId('habit-title'), 'Swim');
    await fireEvent.press(screen.getByTestId('habit-frequency-WEEKLY'));
    await fireEvent.press(screen.getByTestId('habit-target-up'));
    await fireEvent.press(screen.getByTestId('habit-save'));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ title: 'Swim', frequency: 'WEEKLY', targetCount: 2 }));
  });
});
