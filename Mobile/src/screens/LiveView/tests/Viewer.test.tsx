import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import type { LiveViewModel } from '../logic/useLiveView';
import { Viewer } from '../Viewer';

const model = { phase: 'waiting', kind: 'CAMERA', facing: 'front', streamUrl: null, childOnline: false, stop: jest.fn(), turn: jest.fn() } as unknown as LiveViewModel;

describe('Viewer', () => {
  it('waits for the child, saying when their phone is away', async () => {
    await renderWithApp(<Viewer model={model} />);
    expect(screen.getByText(/does not look connected/)).toBeTruthy();
    expect(screen.queryByTestId('live-turn')).toBeNull();
    await fireEvent.press(screen.getByTestId('live-end'));
    expect(model.stop).toHaveBeenCalled();
  });

  it('switches cameras while live', async () => {
    await renderWithApp(<Viewer model={{ ...model, phase: 'live', streamUrl: 'stream://1' }} />);
    await fireEvent.press(screen.getByTestId('live-turn'));
    expect(model.turn).toHaveBeenCalled();
  });

  it('shows connecting until a video frame is rendered', async () => {
    const onVideoFrame = jest.fn();
    await renderWithApp(<Viewer model={{ ...model, phase: 'connecting', streamUrl: 'stream://1', onVideoFrame } as LiveViewModel} />);
    expect(screen.getByTestId('live-status')).toHaveTextContent(/Approved\. Connecting and waiting for media/);
    await fireEvent(screen.getByTestId('live-video'), 'dimensionsChange', { nativeEvent: { width: 640, height: 480 } });
    expect(onVideoFrame).toHaveBeenCalledTimes(1);
  });

  it('lets the parent mute their microphone during a camera viewing', async () => {
    const toggleMic = jest.fn();
    await renderWithApp(<Viewer model={{ ...model, phase: 'connecting', micReady: true, micOn: true, toggleMic } as LiveViewModel} />);
    await fireEvent.press(screen.getByTestId('live-mic'));
    expect(toggleMic).toHaveBeenCalledTimes(1);
  });
});
