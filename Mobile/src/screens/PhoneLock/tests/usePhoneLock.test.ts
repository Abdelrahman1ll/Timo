import { act } from '@testing-library/react-native';
import { wellbeing } from '../../../../modules/timo-wellbeing';
import { renderLogic, signedInStore, USER } from '../../../shared/testing/app';
import { sessionActions } from '../../../shared/store/session';
import { minutesUntilMidnight, usePhoneLock } from '../logic/usePhoneLock';

const childStore = () => {
  const store = signedInStore();
  store.dispatch(sessionActions.userUpdated({ ...USER, role: 'CHILD' }));
  return store;
};

describe('usePhoneLock', () => {
  const original = global.fetch;
  afterEach(() => {
    global.fetch = original;
    jest.restoreAllMocks();
  });

  it.each([
    [403, 'wrong'],
    [500, 'offline'],
  ])('keeps the phone locked when the server answers %i', async (status, failure) => {
    global.fetch = jest.fn(async () => new Response('{}', { status })) as unknown as typeof fetch;
    const unlock = jest.spyOn(wellbeing, 'unlockPhone');
    const { result } = await renderLogic(usePhoneLock, childStore());
    await act(async () => result.current.open(30));
    expect(result.current.failure).toBe(failure);
    expect(unlock).not.toHaveBeenCalled();
  });

  it('counts the minutes left in the day', () => {
    expect(minutesUntilMidnight(new Date(2026, 0, 1, 23, 0))).toBe(60);
  });
});
