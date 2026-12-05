import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { AlarmRow } from '../AlarmRow';

const alarm = {
  id: 'a', title: 'Dinner', message: null, taskId: null, taskTitle: null, fireAt: '2026-12-05T10:00:00Z', nextAt: null, repeatMinutes: null,
  maxSends: 1, sendCount: 1, lastSentAt: '2026-12-05T10:00:00Z', received: false, receivedAt: null, completedAfter: false,
};

describe('AlarmRow', () => {
  it('claims nothing before the phone confirms', async () => {
    const onResend = jest.fn();
    await renderWithApp(<AlarmRow alarm={alarm} onResend={onResend} onRemove={jest.fn()} />);
    expect(screen.getByText(/not received yet/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('resend-Dinner'));
    expect(onResend).toHaveBeenCalled();
  });

  it('says when it arrived and that the task followed', async () => {
    await renderWithApp(<AlarmRow alarm={{ ...alarm, received: true, receivedAt: '2026-12-05T10:01:00Z', completedAfter: true }} onResend={jest.fn()} onRemove={jest.fn()} />);
    expect(screen.getByText(/Received on the phone/)).toBeTruthy();
    expect(screen.getByText('Task completed after the reminder')).toBeTruthy();
  });
});
