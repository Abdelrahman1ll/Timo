import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { SharingBanner } from '../SharingBanner';

const session = { id: 's1', kind: 'CAMERA' as const, facing: 'front' as const, status: 'REQUESTED' as const, reason: null, childId: 'c1', childName: 'Omar', parentName: 'Mona' };

describe('SharingBanner', () => {
  it('shows what is being shared and lets the child stop it', async () => {
    const stop = jest.fn();
    await renderWithApp(<SharingBanner session={session} starting={false} onStop={stop} />);
    expect(screen.getByText('Sharing your camera and microphone with Mona')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('live-stop'));
    expect(stop).toHaveBeenCalled();
  });
});
