import { waitFor } from '@testing-library/react-native';
import * as Notifications from 'expo-notifications';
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

  it('notices a refused permission', async () => {
    jest.mocked(Notifications.getPermissionsAsync).mockResolvedValueOnce({ granted: false, canAskAgain: false } as never);
    const { result } = await renderLogic(useNotifications);
    await waitFor(() => expect(result.current.allowed).toBe(false));
  });
});
