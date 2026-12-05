import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { AppHistory } from '../AppHistory';

const app = { appIdentifier: 'a', appName: 'Video', durationSec: 5400, launches: 4, daily: [3600, 1800] };

describe('AppHistory', () => {
  it('opens the history of the chosen app', async () => {
    const onToggle = jest.fn();
    await renderWithApp(<AppHistory apps={[app]} days={['2026-12-04', '2026-12-05']} selected="a" onToggle={onToggle} />);
    expect(screen.getByTestId('app-history')).toBeTruthy();
    expect(screen.getByText(/opened 4 times/)).toBeTruthy();
    await fireEvent.press(screen.getByTestId('usage-a'));
    expect(onToggle).toHaveBeenCalledWith('a');
  });
});
