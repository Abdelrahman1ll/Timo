import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { toLocalDate } from '../../../shared/domain/dates';
import { makeTask, renderWithApp, signedInStore } from '../../../shared/testing/app';
import { CalendarScreen } from '../design/CalendarScreen';

describe('CalendarScreen', () => {
  it('offers to add a task on an empty day', async () => {
    await renderWithApp(<CalendarScreen />);
    await fireEvent.press(screen.getByTestId('empty-action'));
    expect(router.navigate).toHaveBeenCalledWith({ pathname: '/tasks', params: { create: '1', date: toLocalDate(new Date()) } });
  });

  it('uses the shared selection toolbar and confirms calendar task deletion', async () => {
    const today = toLocalDate(new Date());
    const store = signedInStore({ tasks: [makeTask({ date: today })] });
    jest.mocked(global.fetch).mockReset().mockResolvedValue(new Response(null, { status: 204 }));
    await renderWithApp(<CalendarScreen />, store);

    await fireEvent(screen.getByTestId('task-Write report'), 'longPress');
    expect(screen.getByTestId('task-selection-toolbar')).toBeTruthy();
    expect(screen.queryByTestId('select-Write report')).toBeNull();
    await fireEvent.press(screen.getByTestId('task-selection-delete'));
    expect(global.fetch).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByTestId('task-selection-confirm-delete'));
    await waitFor(() => expect(store.getState().data.snapshot.tasks).toHaveLength(0));
  });
});
