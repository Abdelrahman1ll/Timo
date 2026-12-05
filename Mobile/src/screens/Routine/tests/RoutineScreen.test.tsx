import { fireEvent, screen } from '@testing-library/react-native';
import { makeRoutine, renderWithApp, signedInStore } from '../../../shared/testing/app';
import { RoutineScreen } from '../design/RoutineScreen';

describe('RoutineScreen', () => {
  it('creates a routine and opens a new item', async () => {
    await renderWithApp(<RoutineScreen />, signedInStore({ routines: [makeRoutine()] }));
    await fireEvent.changeText(screen.getByTestId('routine-name'), 'Evening');
    await fireEvent.press(screen.getByTestId('routine-create'));
    expect(screen.getByTestId('add-item-Evening')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('add-item-Morning'));
    expect(screen.getByTestId('item-title')).toBeTruthy();
  });
});
