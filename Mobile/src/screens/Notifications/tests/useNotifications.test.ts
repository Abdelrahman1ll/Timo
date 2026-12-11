import { waitFor } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
import { api } from '../../../shared/api/api';
import { addDays, toLocalDate } from '../../../shared/domain/dates';
import { makeTask, renderLogic, signedInStore } from '../../../shared/testing/app';
import { useNotifications } from '../logic/useNotifications';

describe('useNotifications', () => {
  it('lists upcoming alarms planned on this phone', async () => {
    const task = makeTask({
      date: addDays(toLocalDate(new Date()), 1),
      startTime: '09:00',
      reminders: [{ id: 'r', offsetMinutes: 0, isAlarm: false, snoozedUntil: null }],
    });
    const { result } = await renderLogic(useNotifications, signedInStore({ tasks: [task] }));
    expect(result.current.upcoming[0].title).toBe('Write report');
  });

  it('marks what was seen as read on leaving', async () => {
    const markAll = jest.fn();
    jest.spyOn(api, 'useNotificationsQuery').mockReturnValue({ data: { items: [], unread: 2 }, isError: false, refetch: jest.fn() } as never);
    jest.spyOn(api, 'useMarkAllReadMutation').mockReturnValue([markAll, {}] as never);
    const { unmount } = await renderLogic(useNotifications);
    expect(markAll).not.toHaveBeenCalled();
    await unmount();
    expect(markAll).toHaveBeenCalledTimes(1);
    jest.restoreAllMocks();
  });

  it('notices a refused permission', async () => {
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValueOnce({ granted: false, canAskAgain: false } as never);
    const { result } = await renderLogic(useNotifications);
    await waitFor(() => expect(result.current.allowed).toBe(false));
  });
});
