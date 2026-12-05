import { screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { LiveShareOverlay } from '../design/LiveShareOverlay';

describe('LiveShareOverlay', () => {
  it('shows nothing while nobody asks', async () => {
    await renderWithApp(<LiveShareOverlay />);
    expect(screen.queryByTestId('live-banner')).toBeNull();
    expect(screen.queryByTestId('live-ask')).toBeNull();
  });
});
