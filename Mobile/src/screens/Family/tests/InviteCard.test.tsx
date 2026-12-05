import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import { InviteCard, qrContent } from '../InviteCard';

const invite = { code: 'ABCDEFGH', expiresAt: new Date(Date.now() + 600_000).toISOString() };

describe('InviteCard', () => {
  it('shows a live code in two readable halves', async () => {
    await renderWithApp(<InviteCard invite={invite} expired={false} creating={false} onCreate={jest.fn()} />);
    expect(screen.getByTestId('pair-code')).toHaveTextContent('ABCD-EFGH');
    expect(qrContent(invite.code)).toBe('timo-pair:ABCDEFGH');
  });

  it('hides an expired code and offers a new one', async () => {
    const onCreate = jest.fn();
    await renderWithApp(<InviteCard invite={invite} expired creating={false} onCreate={onCreate} />);
    expect(screen.queryByTestId('pair-code')).toBeNull();
    await fireEvent.press(screen.getByTestId('create-code'));
    expect(onCreate).toHaveBeenCalled();
  });
});
