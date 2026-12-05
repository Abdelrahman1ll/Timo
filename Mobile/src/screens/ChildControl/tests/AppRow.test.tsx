import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { AppRow } from '../AppRow';

const rule = { id: 'r', appIdentifier: 'a', appName: 'Video', blocked: false, dailyMinutes: 45, dayOverrides: null, blockWindows: null };
const app = { appIdentifier: 'a', displayName: 'Video', category: null, usedSec: 900, launches: 3, rule };

describe('AppRow', () => {
  it('shows what is left and offers to block', async () => {
    const onToggle = jest.fn();
    await renderWithApp(<AppRow app={app} today="2026-03-04" onOpen={jest.fn()} onToggle={onToggle} />);
    expect(screen.getByText(/30.*left/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('block-a'));
    expect(onToggle).toHaveBeenCalled();
  });
});
