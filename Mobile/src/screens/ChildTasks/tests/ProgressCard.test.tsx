import { screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { ProgressCard } from '../ProgressCard';

describe('ProgressCard', () => {
  it('shows the share done and what is late', async () => {
    await renderWithApp(<ProgressCard summary={{ completed: 1, pending: 2, overdue: 1, percentage: 25 }} />);
    expect(screen.getByText('25% done')).toBeTruthy();
    expect(screen.getByText('Overdue: 1')).toBeTruthy();
  });
});
