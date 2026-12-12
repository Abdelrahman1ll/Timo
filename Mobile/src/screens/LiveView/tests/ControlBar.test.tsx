import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { ControlBar } from '../ControlBar';

describe('ControlBar', () => {
  it('says why control is missing', async () => {
    await renderWithApp(<ControlBar available={false} on={false} onToggle={jest.fn()} onKey={jest.fn()} />);
    expect(screen.getByTestId('live-control-unavailable')).toBeTruthy();
  });

  it('offers the three phone buttons once control is on', async () => {
    const onKey = jest.fn();
    await renderWithApp(<ControlBar available on onToggle={jest.fn()} onKey={onKey} />);
    await fireEvent.press(screen.getByTestId('live-key-home'));
    expect(onKey).toHaveBeenCalledWith('home');
  });
});
