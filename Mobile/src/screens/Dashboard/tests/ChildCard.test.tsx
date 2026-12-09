import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { ChildCard } from '../ChildCard';
import en from '../locales/en';

const child = {
  id: 'c1', name: 'Omar', device: { name: 'Phone', platform: 'ANDROID' as const, lastSeenAt: '2026-12-05T10:00:00Z', lastSyncAt: null, online: true, status: 'ACTIVE' as const },
  deviceUsageLimit: { enabled: true, dailyMinutes: 120, usedSec: 5400, remainingSec: 1800, expired: false, enforcement: 'PARTIAL' as const },
  protectionActive: false, screenSec: null, topApps: [], weekViolations: 2,
  restrictions: [{ appIdentifier: '*', appName: '', blocked: false, allowanceMinutes: 120, usedMinutes: 90, remainingMinutes: 30 }],
  tasks: { completed: 1, pending: 2, overdue: 0, percentage: 33 }, alarms: { waiting: 0, unconfirmed: 0 },
};

describe('ChildCard', () => {
  it('tells missing data from no use and warns when rules are not enforced', async () => {
    const onOpen = jest.fn();
    await renderWithApp(<ChildCard child={child} onOpen={onOpen} />);
    expect(screen.getByText(en.noData)).toBeTruthy();
    expect(screen.getByText(en.inactive)).toBeTruthy();
    expect(screen.getByText('Phone · online now')).toBeTruthy();
    expect(screen.getByTestId('device-usage-limit-c1')).toHaveTextContent('Daily limit: 2h 0m');
    expect(screen.getByTestId('device-used-time-c1')).toHaveTextContent('Used: 1h 30m');
    expect(screen.getByTestId('device-remaining-time-c1')).toHaveTextContent('Remaining: 30m');
    expect(screen.getByTestId('device-expiration-status-c1')).toHaveTextContent('Expiration: Not expired');
    expect(screen.getByText(/Whole phone: .*30.* left/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('open-tasks-Omar'));
    expect(onOpen).toHaveBeenCalledWith('/child-tasks');
  });

  it('shows an expired whole-device limit and does not call an unreachable phone uninstalled', async () => {
    await renderWithApp(
      <ChildCard
        child={{
          ...child,
          device: { ...child.device!, online: false, status: 'UNREACHABLE' },
          deviceUsageLimit: { ...child.deviceUsageLimit, expired: true, usedSec: 7200, remainingSec: 0 },
        }}
        onOpen={jest.fn()}
      />,
    );
    expect(screen.getByTestId('device-restriction-status-c1')).toHaveTextContent(/Restriction: Enabled/);
    expect(screen.getByTestId('device-expiration-status-c1')).toHaveTextContent(/Expiration: Expired/);
    expect(screen.getByText(en.deviceLimitExpired)).toBeTruthy();
    expect(screen.getByText(en.unreachableDetail)).toBeTruthy();
    expect(screen.queryByText(/application has been uninstalled/i)).toBeNull();
  });

  it('explains iOS uninstall limitations instead of claiming removal protection', async () => {
    await renderWithApp(
      <ChildCard child={{ ...child, device: { ...child.device!, platform: 'IOS' } }} onOpen={jest.fn()} />,
    );
    expect(screen.getByText(en.iosRemovalLimit)).toBeTruthy();
  });

  it('requires the parent password before sending a device-specific removal authorization', async () => {
    const protectedChild = {
      ...child,
      device: { ...child.device!, removalProtectionActive: true },
    };
    const originalFetch = global.fetch;
    const fetch = jest.fn(async () => new Response(JSON.stringify({ expiresAt: '2026-12-05T10:05:00Z' }), { status: 201 }));
    global.fetch = fetch as unknown as typeof global.fetch;
    try {
      await renderWithApp(<ChildCard child={protectedChild} onOpen={jest.fn()} />);
      await fireEvent.press(screen.getByTestId('authorize-removal-c1'));
      expect(screen.getByTestId('removal-parent-password-c1').props.secureTextEntry).toBe(true);
      await fireEvent.changeText(screen.getByTestId('removal-parent-password-c1'), 'parent-secret');
      await fireEvent.press(screen.getByTestId('removal-confirm-c1'));
      await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));
      await waitFor(() => expect(screen.getByTestId('removal-authorized-c1')).toBeTruthy());
    } finally {
      global.fetch = originalFetch;
    }
  });
});
