import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { SharingBanner } from '../SharingBanner';

const session = { id: 's1', kind: 'CAMERA' as const, facing: 'front' as const, status: 'REQUESTED' as const, reason: null, childId: 'c1', childName: 'Omar', parentName: 'Mona' };

describe('SharingBanner', () => {
  it('names who is viewing and stops on request', async () => {
    const stop = jest.fn();
    await renderWithApp(<SharingBanner session={session} starting={false} onStop={stop} />);
    expect(screen.getByText('Mona is viewing your camera')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('live-stop'));
    expect(stop).toHaveBeenCalled();
  });
});
