import { fireEvent, screen } from '@testing-library/react-native';
import { queued, renderWithApp, signedInStore } from '../../../shared/testing/app';
import { SettingsScreen } from '../design/SettingsScreen';

describe('SettingsScreen', () => {
  it('queues a theme change', async () => {
    const store = signedInStore();
    await renderWithApp(<SettingsScreen />, store);
    await fireEvent.press(screen.getByTestId('theme-dark'));
    expect(queued(store)).toContainEqual({ type: 'settings.update', patch: { theme: 'dark' } });
  });
});
