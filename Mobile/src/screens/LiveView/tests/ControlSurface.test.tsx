import { fireEvent, render, screen } from '@testing-library/react-native';
import { ControlSurface } from '../ControlSurface';

describe('ControlSurface', () => {
  it('sends a touch as fractions of the child’s screen', async () => {
    const onInput = jest.fn();
    await render(<ControlSurface video={{ width: 100, height: 200 }} onInput={onInput} />);
    const surface = screen.getByTestId('live-control-surface');
    await fireEvent(surface, 'layout', { nativeEvent: { layout: { width: 100, height: 200 } } });
    await fireEvent(surface, 'responderGrant', { nativeEvent: { locationX: 50, locationY: 100 } });
    await fireEvent(surface, 'responderRelease', { nativeEvent: { locationX: 50, locationY: 20 } });
    expect(onInput).toHaveBeenCalledWith(expect.objectContaining({ t: 'touch', x1: 0.5, y1: 0.5, x2: 0.5, y2: 0.1 }));
  });
});
