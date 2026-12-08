import { screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { ParentRules } from '../ParentRules';

const rule = { id: 'r', appIdentifier: 'com.game', appName: 'Game', blocked: false, dailyMinutes: 30, dayOverrides: null, blockWindows: null };

describe('ParentRules', () => {
  it('shows the time left of what a parent allowed', async () => {
    await renderWithApp(<ParentRules rules={[rule]} usageMs={{ 'com.game': 600_000 }} phoneMs={0} measured today="2026-03-04" />);
    expect(screen.getByText('10m used of 30m · 20m left')).toBeTruthy();
  });

  it('shows nothing when there are no rules', async () => {
    await renderWithApp(<ParentRules rules={[]} usageMs={{}} phoneMs={0} measured today="2026-03-04" />);
    expect(screen.queryByTestId('parent-rule-com.game')).toBeNull();
  });

  it('shows a capped, red 100% bar and reached state for an exhausted app limit', async () => {
    await renderWithApp(
      <ParentRules rules={[rule]} usageMs={{ 'com.game': 90 * 60_000 }} phoneMs={0} measured today="2026-03-04" />,
    );
    expect(screen.getByTestId('parent-progress-com.game').props.accessibilityValue).toEqual({ min: 0, max: 100, now: 100 });
    expect(StyleSheet.flatten(screen.getByTestId('parent-progress-fill-com.game').props.style)).toMatchObject({
      width: '100%',
      backgroundColor: '#DC2626',
    });
    expect(screen.getByTestId('parent-limit-reached-com.game')).toBeTruthy();
  });

  it('does not show per-app progress when no daily usage limit is configured', async () => {
    await renderWithApp(
      <ParentRules
        rules={[{ ...rule, dailyMinutes: null }]}
        usageMs={{ 'com.game': 30 * 60_000 }}
        phoneMs={0}
        measured
        today="2026-03-04"
      />,
    );
    expect(screen.queryByTestId('parent-progress-com.game')).toBeNull();
  });
});
