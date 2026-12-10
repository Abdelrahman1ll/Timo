import { fireEvent, screen, waitFor } from '@testing-library/react-native';
import { wellbeing } from '../../../../modules/timo-wellbeing';
import { renderWithApp, signedInStore, signedOutStore, USER } from '../../../shared/testing/app';
import { sessionActions } from '../../../shared/store/session';
import { UninstallGuardScreen } from '../design/UninstallGuardScreen';
import en from '../locales/en';

const childStore = () => {
  const store = signedInStore();
  store.dispatch(sessionActions.userUpdated({ ...USER, role: 'CHILD' }));
  return store;
};

describe('UninstallGuardScreen', () => {
  const original = global.fetch;
  afterEach(() => {
    global.fetch = original;
    jest.restoreAllMocks();
  });

  it('removes nothing when the parent password is wrong', async () => {
    global.fetch = jest.fn(async () => new Response('{}', { status: 403 })) as unknown as typeof fetch;
    const remove = jest.spyOn(wellbeing, 'removeWithParentApproval');
    await renderWithApp(<UninstallGuardScreen />, childStore());
    await fireEvent.changeText(screen.getByTestId('guard-password'), 'guess');
    await fireEvent.press(screen.getByTestId('guard-remove'));
    await waitFor(() => expect(screen.getByText(en.wrong)).toBeTruthy());
    expect(remove).not.toHaveBeenCalled();
  });

  it('sends someone who is signed out to sign in first', async () => {
    await renderWithApp(<UninstallGuardScreen />, signedOutStore());
    expect(screen.getByTestId('guard-signed-out')).toBeTruthy();
    expect(screen.queryByTestId('guard-password')).toBeNull();
  });

  it('is not for a parent’s phone', async () => {
    await renderWithApp(<UninstallGuardScreen />, signedInStore());
    expect(screen.getByTestId('guard-not-child')).toBeTruthy();
  });
});
