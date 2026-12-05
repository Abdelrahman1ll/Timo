import { fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderWithApp } from '../../../shared/testing/app';
import { ConnectionCard } from '../ConnectionCard';

describe('ConnectionCard', () => {
  it('says plainly what a connected parent can see', async () => {
    await renderWithApp(
      <ConnectionCard connection={{ status: 'CONNECTED', parentName: 'Mona', familyName: 'Home', connectedAt: '' }} unreachable={false} syncedAt={null} />,
    );
    expect(screen.getByText('Connected to Mona')).toBeTruthy();
    expect(screen.getByTestId('child-supervision')).toBeTruthy();
    expect(screen.getByText(/camera and microphone are not being watched/)).toBeTruthy();
  });

  it('offers to connect when there is no parent', async () => {
    await renderWithApp(<ConnectionCard connection={{ status: 'NONE' }} unreachable syncedAt={Date.now()} />);
    expect(screen.queryByTestId('child-supervision')).toBeNull();
    await fireEvent.press(screen.getByTestId('child-connect'));
    expect(router.push).toHaveBeenCalledWith('/connect');
  });

  it('does not guess when the status is unknown', async () => {
    await renderWithApp(<ConnectionCard connection={undefined} unreachable syncedAt={null} />);
    expect(screen.getByText('Can\u2019t check the connection right now')).toBeTruthy();
    expect(screen.queryByTestId('child-connect')).toBeNull();
  });
});
