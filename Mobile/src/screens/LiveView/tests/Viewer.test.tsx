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
});
