import { screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { ParentRules } from '../ParentRules';

const rule = { id: 'r', appIdentifier: 'com.game', appName: 'Game', blocked: false, dailyMinutes: 30, dayOverrides: null, blockWindows: null };

describe('ParentRules', () => {
  it('shows the time left of what a parent allowed', async () => {
    await renderWithApp(<ParentRules rules={[rule]} usageMs={{ 'com.game': 600_000 }} phoneMs={0} measured today="2026-03-04" />);
    expect(screen.getByText(/20.*30/)).toBeTruthy();
  });

  it('shows nothing when there are no rules', async () => {
    await renderWithApp(<ParentRules rules={[]} usageMs={{}} phoneMs={0} measured today="2026-03-04" />);
    expect(screen.queryByTestId('parent-rule-com.game')).toBeNull();
  });
});
