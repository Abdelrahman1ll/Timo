import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { wellbeing } from '../../../../modules/timo-wellbeing';
import { api } from '../../../shared/api/api';
import { renderWithApp } from '../../../shared/testing/app';
import { ParentPasswordSheet } from '../ParentPasswordSheet';

const answer = (result: Promise<void>) =>
  jest
    .spyOn(api, 'useVerifyRemovalPasswordMutation')
    .mockReturnValue([jest.fn(() => ({ unwrap: () => result })), { isLoading: false }] as never);

const submit = async () => {
  await fireEvent.changeText(screen.getByTestId('permission-parent-password'), 'secret-123');
  await fireEvent.press(screen.getByTestId('permission-password-confirm'));
};

afterEach(() => jest.restoreAllMocks());

describe('ParentPasswordSheet', () => {
  it('unlocks the settings screens and approves once the server accepts the password', async () => {
    answer(Promise.resolve());
    const unlock = jest.spyOn(wellbeing, 'allowSettingsChange');
    const onApproved = jest.fn();
    await renderWithApp(<ParentPasswordSheet onApproved={onApproved} onClose={jest.fn()} />);
    await submit();
    await waitFor(() => expect(onApproved).toHaveBeenCalled());
    expect(unlock).toHaveBeenCalled();
  });

  it.each([
    [403, 'Incorrect parent password.'],
    ['FETCH_ERROR', 'Could not check the password. Turn the internet on and try again.'],
  ])('stays locked when the check fails with %s', async (status, message) => {
    const failed = Promise.reject({ status });
    failed.catch(() => {});
    answer(failed);
    const onApproved = jest.fn();
    await renderWithApp(<ParentPasswordSheet onApproved={onApproved} onClose={jest.fn()} />);
    await submit();
    await waitFor(() => expect(screen.getByText(message)).toBeTruthy());
    expect(onApproved).not.toHaveBeenCalled();
  });
});
