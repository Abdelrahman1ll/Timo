import { screen } from '@testing-library/react-native';
import { toLocalDate } from '../../../shared/domain/dates';
import { makeTask, renderWithApp, signedInStore } from '../../../shared/testing/app';
import { ChildHomeScreen } from '../design/ChildHomeScreen';

describe('ChildHomeScreen', () => {
  it('shows the day and the connection from what is on the phone', async () => {
    await renderWithApp(<ChildHomeScreen />, signedInStore({ tasks: [makeTask({ date: toLocalDate(new Date()) })] }));
    expect(screen.getByTestId('child-task-Write report')).toBeTruthy();
    expect(screen.getByTestId('child-connection')).toBeTruthy();
  });
});
