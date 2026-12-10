import { screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { AlarmList } from '../AlarmList';

describe('AlarmList', () => {
  it('says when nothing is waiting', async () => {
    await renderWithApp(<AlarmList alarms={[]} recent={[]} />);
    expect(screen.getByText('No alarms waiting.')).toBeTruthy();
  });

  it('lists the next ring', async () => {
    const ring = { key: 'alarm:a1:0', type: 'ALARM' as const, title: 'Dinner', body: 'Come', speech: '', fireAt: Date.now(), channel: 'alarms' as const, sourceId: 'a1' };
    await renderWithApp(<AlarmList alarms={[ring]} recent={[]} />);
    expect(screen.getByTestId('child-alarm-Dinner')).toBeTruthy();
  });
});
