import { fireEvent, screen } from '@testing-library/react-native';
import { useCameraPermissions } from 'expo-camera';
import { renderWithApp } from '../../../shared/testing/app';
import { QrScanner } from '../QrScanner';

describe('QrScanner', () => {
  it('keeps the camera off until asked', async () => {
    const onOpen = jest.fn();
    await renderWithApp(<QrScanner open={false} onOpen={onOpen} onScanned={jest.fn()} />);
    expect(screen.queryByTestId('camera')).toBeNull();
    await fireEvent.press(screen.getByTestId('scan'));
    expect(onOpen).toHaveBeenCalledWith(true);
  });

  it('passes on what the camera reads', async () => {
    const onScanned = jest.fn();
    await renderWithApp(<QrScanner open onOpen={jest.fn()} onScanned={onScanned} />);
    await fireEvent(screen.getByTestId('camera'), 'barcodeScanned', { data: 'timo-pair:ABCD2345' });
    expect(onScanned).toHaveBeenCalledWith('timo-pair:ABCD2345');
  });

  it('explains when the camera is refused', async () => {
    jest.mocked(useCameraPermissions).mockReturnValue([{ granted: false } as never, jest.fn(), jest.fn()]);
    await renderWithApp(<QrScanner open onOpen={jest.fn()} onScanned={jest.fn()} />);
    expect(screen.getByTestId('camera-needed')).toBeTruthy();
  });
});
