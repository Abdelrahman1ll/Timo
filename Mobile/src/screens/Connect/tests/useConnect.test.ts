import { act } from '@testing-library/react-native';
import { renderLogic } from '../../../shared/testing/app';
import en from '../locales/en';
import { useConnect } from '../logic/useConnect';

describe('useConnect', () => {
  it('checks the code before sending it', async () => {
    const { result } = await renderLogic(useConnect);
    await act(async () => result.current.submit());
    expect(result.current.failure).toBe(en.invalid);
  });

  it('refuses a foreign QR code and closes the camera', async () => {
    const { result } = await renderLogic(useConnect);
    await act(async () => result.current.setScanning(true));
    await act(async () => result.current.scanned('https://example.com'));
    expect(result.current.scanning).toBe(false);
    expect(result.current.failure).toBe(en.notOurs);
  });
});
