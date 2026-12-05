import { fireEvent, screen } from '@testing-library/react-native';
import { makeLimit, renderWithApp } from '../../../shared/testing/app';
import { LimitList } from '../LimitList';

describe('LimitList', () => {
  it('offers more time once a limit is spent', async () => {
    const onAllow = jest.fn();
    const status = { id: 'limit-1', name: 'Chat', allowance: 60, used: 60, remaining: 0 };
    await renderWithApp(<LimitList entries={[{ limit: makeLimit(), status, exceptionsLeft: 2 }]} measured onAllow={onAllow} />);
    await fireEvent.press(screen.getByTestId('allow-Chat'));
    expect(onAllow).toHaveBeenCalledWith('limit-1');
  });
});
