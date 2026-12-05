import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { HabitsScreen } from '../design/HabitsScreen';

describe('HabitsScreen', () => {
  it('opens the editor from the empty state', async () => {
    await renderWithApp(<HabitsScreen />);
    await fireEvent.press(screen.getByTestId('empty-action'));
    expect(screen.getByTestId('habit-title')).toBeTruthy();
  });
});
