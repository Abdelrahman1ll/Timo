import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { PermissionList } from '../PermissionList';

const capabilities = {
  usageAccess: true,
  overlay: false,
  exactAlarms: true,
  batteryUnrestricted: true,
  monitoring: false,
  deviceAdmin: false,
  uninstallWatch: false,
  deviceOwner: false,
  uninstallBlocked: false,
  servicesProtected: false,
  wholePhoneLimitActive: false,
  guard: false,
};

describe('PermissionList', () => {
  it('asks only for what is missing', async () => {
    const onGrant = jest.fn();
    await renderWithApp(<PermissionList platform="android" capabilities={capabilities} onGrant={onGrant} />);
    expect(screen.queryByTestId('grant-usageAccess')).toBeNull();
    await fireEvent.press(screen.getByTestId('grant-overlay'));
    expect(onGrant).toHaveBeenCalledWith('overlay');
  });

  it('asks a child for the parent password before allowing or changing anything', async () => {
    const onGrant = jest.fn();
    await renderWithApp(<PermissionList platform="android" capabilities={capabilities} child allowManage onGrant={onGrant} />);
    await fireEvent.press(screen.getByTestId('grant-overlay'));
    expect(screen.getByTestId('permission-parent-password')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('sheet-close'));
    await fireEvent.press(screen.getByTestId('manage-usageAccess'));
    expect(screen.getByTestId('permission-parent-password')).toBeTruthy();
    expect(onGrant).not.toHaveBeenCalled();
  });

  it('asks for removal protection on a child’s phone only', async () => {
    const onGrant = jest.fn();
    const { rerender } = await renderWithApp(<PermissionList platform="android" capabilities={capabilities} onGrant={onGrant} />);
    expect(screen.queryByTestId('grant-deviceAdmin')).toBeNull();
    await rerender(<PermissionList platform="android" capabilities={capabilities} child onGrant={onGrant} />);
    expect(screen.getByTestId('grant-deviceAdmin')).toBeTruthy();
    expect(screen.getByTestId('grant-uninstallWatch')).toBeTruthy();
    expect(screen.queryByTestId('uninstall-protection-status')).toBeNull();
    expect(onGrant).not.toHaveBeenCalled();
  });

  it('reports uninstall protection only when Device Owner policies are active', async () => {
    const onGrant = jest.fn();
    const { rerender } = await renderWithApp(<PermissionList platform="android" capabilities={capabilities} child onGrant={onGrant} />);
    expect(screen.queryByText(/Not protected from removal/)).toBeNull();
    await rerender(
      <PermissionList
        platform="android"
        child
        onGrant={onGrant}
        capabilities={{ ...capabilities, deviceOwner: true, uninstallBlocked: true, servicesProtected: true }}
      />,
    );
    expect(screen.queryByText(/Android is blocking Timo from being uninstalled/)).toBeNull();
  });
});
