import { screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { ConnectScreen } from '../design/ConnectScreen';

describe('ConnectScreen', () => {
  it('offers scanning and typing', async () => {
    await renderWithApp(<ConnectScreen />);
    expect(screen.getByTestId('scan')).toBeTruthy();
    expect(screen.getByTestId('code-input')).toBeTruthy();
  });
});
