import { fireEvent, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { toLocalDate } from '../../../shared/domain/dates';
import { renderWithApp } from '../../../shared/testing/app';
import { CalendarScreen } from '../design/CalendarScreen';

describe('CalendarScreen', () => {
  it('offers to add a task on an empty day', async () => {
    await renderWithApp(<CalendarScreen />);
    await fireEvent.press(screen.getByTestId('empty-action'));
    expect(router.navigate).toHaveBeenCalledWith({ pathname: '/tasks', params: { create: '1', date: toLocalDate(new Date()) } });
  });
});
