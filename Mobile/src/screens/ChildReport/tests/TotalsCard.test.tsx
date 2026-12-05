import { screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { TotalsCard } from '../TotalsCard';
import en from '../locales/en';

describe('TotalsCard', () => {
  it('says there is no data instead of showing zero', async () => {
    await renderWithApp(<TotalsCard totals={{ screenSec: 0, averageSec: null, violations: 0, tasksDone: 1, tasksTotal: 2, alarmsSent: 3, alarmsReceived: 1 }} />);
    expect(screen.getByText(en.noData)).toBeTruthy();
    expect(screen.getByText('Assigned tasks done: 1 of 2')).toBeTruthy();
    expect(screen.queryByTestId('report-total')).toBeNull();
  });
});
