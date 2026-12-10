import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { wellbeing } from '../../../../modules/timo-wellbeing';
import { api } from '../../../shared/api/api';
import { renderWithApp, signedInStore, USER } from '../../../shared/testing/app';
import { sessionActions } from '../../../shared/store/session';
import { PhoneLockScreen } from '../design/PhoneLockScreen';

const childStore = () => {
  const store = signedInStore();
  store.dispatch(sessionActions.userUpdated({ ...USER, role: 'CHILD' }));
  return store;
};

describe('PhoneLockScreen', () => {
  afterEach(() => jest.restoreAllMocks());

  it('opens the phone for the chosen time once the parent password is accepted', async () => {
    jest
      .spyOn(api, 'useVerifyRemovalPasswordMutation')
      .mockReturnValue([() => ({ unwrap: () => Promise.resolve() }), { isLoading: false }] as never);
    const unlock = jest.spyOn(wellbeing, 'unlockPhone');
    await renderWithApp(<PhoneLockScreen />, childStore());
    await fireEvent.changeText(screen.getByTestId('phone-lock-password'), 'secret');
    await fireEvent.press(screen.getByTestId('phone-lock-half-hour'));
    await waitFor(() => expect(screen.getByTestId('phone-lock-opened')).toBeTruthy());
    expect(unlock).toHaveBeenCalledWith(30);
  });

  it('is not for a parent’s phone', async () => {
    await renderWithApp(<PhoneLockScreen />, signedInStore());
    expect(screen.getByTestId('phone-lock-not-child')).toBeTruthy();
    expect(screen.queryByTestId('phone-lock-password')).toBeNull();
  });
});
