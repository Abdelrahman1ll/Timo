import { fireEvent, screen } from '@testing-library/react-native';
import { renderWithApp } from '../../../shared/testing/app';
import en from '../locales/en';
import { ParentApprovalSheet } from '../ParentApprovalSheet';

describe('ParentApprovalSheet', () => {
  it('sends the typed parent password once confirmed', async () => {
    const onConfirm = jest.fn();
    await renderWithApp(<ParentApprovalSheet approval={{ kind: 'signOut' }} busy={false} error={null} onConfirm={onConfirm} onClose={jest.fn()} />);
    expect(screen.getByText(en.parentApproval.signOut)).toBeTruthy();
    expect(screen.getByText(en.parentApproval.explain)).toBeTruthy();
    await fireEvent.changeText(screen.getByTestId('profile-parent-password'), 'parent-pass');
    await fireEvent.press(screen.getByTestId('profile-parent-confirm'));
    expect(onConfirm).toHaveBeenCalledWith('parent-pass');
  });

  it('says why the password was not accepted', async () => {
    await renderWithApp(<ParentApprovalSheet approval={{ kind: 'deleteAccount' }} busy={false} error="wrong" onConfirm={jest.fn()} onClose={jest.fn()} />);
    expect(screen.getByText(en.parentApproval.wrong)).toBeTruthy();
  });
});
