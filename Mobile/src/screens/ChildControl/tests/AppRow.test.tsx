import { fireEvent, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { palettes } from '../../../shared/theme/tokens';
import { AppRow } from '../AppRow';

const rule = { id: 'r', appIdentifier: 'a', appName: 'Video', blocked: false, dailyMinutes: 45, dayOverrides: null, blockWindows: null };
const app = { appIdentifier: 'a', displayName: 'Video', category: null, usedSec: 900, launches: 3, rule };

describe('AppRow', () => {
  it('shows what is left and offers to block', async () => {
    const onToggle = jest.fn();
    await renderWithApp(<AppRow app={app} today="2026-03-04" onOpen={jest.fn()} onToggle={onToggle} />);
    expect(screen.getByText(/15.*45.*30/)).toBeTruthy();
    expect(screen.getByTestId('app-progress-a').props.accessibilityValue).toEqual({ min: 0, max: 100, now: 33 });
    await fireEvent.press(screen.getByTestId('block-a'));
    expect(onToggle).toHaveBeenCalled();
  });

  it('uses the reached-limit color when usage exceeds the configured time', async () => {
    await renderWithApp(<AppRow app={{ ...app, usedSec: 3600 }} today="2026-03-04" onOpen={jest.fn()} onToggle={jest.fn()} />);
    expect(screen.getByTestId('app-progress-a').props.accessibilityValue).toEqual({ min: 0, max: 100, now: 100 });
    expect(screen.getByTestId('app-limit-reached-a')).toBeTruthy();
    expect(StyleSheet.flatten(screen.getByTestId('app-progress-fill-a').props.style).backgroundColor).toBe(palettes.light.coral);
  });

  it('does not show a limit progress bar when no daily allowance is configured', async () => {
    await renderWithApp(<AppRow app={{ ...app, rule: { ...rule, dailyMinutes: null } }} today="2026-03-04" onOpen={jest.fn()} onToggle={jest.fn()} />);
    expect(screen.queryByTestId('app-progress-a')).toBeNull();
  });
});
