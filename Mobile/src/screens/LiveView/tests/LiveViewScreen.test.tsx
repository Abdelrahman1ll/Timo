import { screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { LiveViewScreen } from '../design/LiveViewScreen';

describe('LiveViewScreen', () => {
  it('starts idle', async () => {
    await renderWithApp(<LiveViewScreen />);
    expect(screen.getByTestId('live-CAMERA')).toBeTruthy();
    expect(screen.queryByTestId('live-viewer')).toBeNull();
  });
});
