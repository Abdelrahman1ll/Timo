import NetInfo from '@react-native-community/netinfo';
import { act, fireEvent, screen } from '@testing-library/react-native';
import { wellbeing } from '../../../modules/timo-wellbeing';
import { renderWithApp } from '../testing/app';
import { findNewApk } from '../updates/apkUpdate';
import { UpdatePrompt } from '../updates/UpdatePrompt';

jest.mock('../updates/apkUpdate', () => ({ findNewApk: jest.fn() }));

const find = jest.mocked(findNewApk);

async function show(path: string | null) {
  find.mockResolvedValue(path);
  let network!: (state: { isConnected: boolean }) => void;
  jest.spyOn(NetInfo, 'addEventListener').mockImplementation((listener) => {
    network = listener as never;
    return jest.fn();
  });
  await renderWithApp(<UpdatePrompt />);
  await act(async () => network({ isConnected: true }));
}

describe('UpdatePrompt', () => {
  beforeEach(() => jest.clearAllMocks());

  it('shows nothing while there is no new version', async () => {
    await show(null);
    expect(find).toHaveBeenCalled();
    expect(screen.queryByTestId('update-install')).toBeNull();
  });

  it('installs the downloaded version', async () => {
    const install = jest.spyOn(wellbeing, 'installApk').mockResolvedValue('started');
    await show('/cache/new.apk');
    await fireEvent.press(screen.getByTestId('update-install'));
    expect(install).toHaveBeenCalledWith('/cache/new.apk');
  });

  it('explains the permission Android asks for the first time', async () => {
    jest.spyOn(wellbeing, 'installApk').mockResolvedValue('needsPermission');
    await show('/cache/new.apk');
    await fireEvent.press(screen.getByTestId('update-install'));
    expect(screen.getByText(/Allow Timo to install apps|اسمح لتيمو/)).toBeTruthy();
  });

  it('can be put off', async () => {
    await show('/cache/new.apk');
    await fireEvent.press(screen.getByTestId('update-later'));
    expect(screen.queryByTestId('update-install')).toBeNull();
  });
});
