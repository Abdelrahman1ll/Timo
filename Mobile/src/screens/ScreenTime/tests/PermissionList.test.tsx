import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { PermissionList } from '../PermissionList';

const capabilities = { usageAccess: true, overlay: false, exactAlarms: true, batteryUnrestricted: true, monitoring: false, deviceAdmin: false, guard: false };

describe('PermissionList', () => {
  it('asks only for what is missing', async () => {
    const onGrant = jest.fn();
    await renderWithApp(<PermissionList platform="android" capabilities={capabilities} onGrant={onGrant} />);
    expect(screen.queryByTestId('grant-usageAccess')).toBeNull();
    await fireEvent.press(screen.getByTestId('grant-overlay'));
    expect(onGrant).toHaveBeenCalledWith('overlay');
  });

  it('asks a child, and only a child, to protect Timo from removal', async () => {
    const onGrant = jest.fn();
    const { rerender } = await renderWithApp(<PermissionList platform="android" capabilities={capabilities} onGrant={onGrant} />);
    expect(screen.queryByTestId('grant-deviceAdmin')).toBeNull();
    await rerender(<PermissionList platform="android" capabilities={capabilities} child onGrant={onGrant} />);
    await fireEvent.press(screen.getByTestId('grant-deviceAdmin'));
    expect(onGrant).toHaveBeenCalledWith('deviceAdmin');
  });
});
