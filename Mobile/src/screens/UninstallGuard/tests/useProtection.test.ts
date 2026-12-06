import { wellbeing } from '../../../../modules/timo-wellbeing';
import { renderLogic, signedInStore, USER } from '../../../shared/testing/app';
import { sessionActions } from '../../../shared/store/session';
import en from '../locales/en';
import { useProtection } from '../logic/useProtection';

afterEach(() => jest.restoreAllMocks());

describe('useProtection', () => {
  it('turns the guard on for a child, in the words of their language', async () => {
    const guard = jest.spyOn(wellbeing, 'setGuard');
    const store = signedInStore();
    store.dispatch(sessionActions.userUpdated({ ...USER, role: 'CHILD' }));
    await renderLogic(useProtection, store);
    expect(guard).toHaveBeenCalledWith(true, expect.objectContaining({ title: en.native.title, enter: en.native.enter }));
  });

  it('leaves a parent’s phone alone', async () => {
    const guard = jest.spyOn(wellbeing, 'setGuard');
    await renderLogic(useProtection, signedInStore());
    expect(guard).not.toHaveBeenCalled();
  });
});
