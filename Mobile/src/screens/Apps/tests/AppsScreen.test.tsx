import { fireEvent, screen } from '@testing-library/react-native';
import { makeApp, renderWithApp, signedInStore } from '../../../shared/testing/app';
import { AppsScreen } from '../design/AppsScreen';

describe('AppsScreen', () => {
  it('opens a controlled app and a new group', async () => {
    await renderWithApp(<AppsScreen />, signedInStore({ applications: [makeApp()] }));
    await fireEvent.press(screen.getByTestId('app-Chat'));
    expect(screen.getByTestId('target-save')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('sheet-close'));
    await fireEvent.press(screen.getByTestId('new-group'));
    expect(screen.getByTestId('group-name')).toBeTruthy();
  });
});
