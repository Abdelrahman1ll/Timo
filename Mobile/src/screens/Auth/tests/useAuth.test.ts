import { act, waitFor } from '@testing-library/react-native';
import { renderLogic, signedOutStore } from '../../../shared/testing/app';
import { useAuth } from '../logic/useAuth';
import en from '../locales/en';

describe('useAuth', () => {
  it('reports field errors without calling the server', async () => {
    const { result } = await renderLogic(useAuth, signedOutStore());
    await act(async () => result.current.submit());
    expect(result.current.errors).toEqual({ email: true, password: true });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('requires matching password confirmation when signing up', async () => {
    const { result } = await renderLogic(useAuth, signedOutStore());
    await act(async () => {
      result.current.setMode('signUp');
      result.current.set('name')('Sara');
      result.current.set('email')('sara@example.com');
      result.current.set('password')('long-enough');
      result.current.set('confirmPassword')('different');
    });
    await act(async () => result.current.submit());
    expect(result.current.errors).toEqual({ confirmPassword: true });
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('says so when the server cannot be reached', async () => {
    const store = signedOutStore();
    const { result } = await renderLogic(useAuth, store);
    await act(async () => {
      result.current.set('email')('sara@example.com');
      result.current.set('password')('long-enough');
    });
    await act(async () => result.current.submit());
    await waitFor(() => expect(result.current.failure).toBe(en.errors.network));
    expect(store.getState().session.status).toBe('signedOut');
  });

  it('explains that a phone linked to a child cannot open another account', async () => {
    jest.mocked(global.fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ message: 'This phone is linked to another account' }), { status: 403 }),
    );
    const { result } = await renderLogic(useAuth, signedOutStore());
    await act(async () => {
      result.current.set('email')('sara@example.com');
      result.current.set('password')('long-enough');
    });
    await act(async () => result.current.submit());
    await waitFor(() => expect(result.current.failure).toBe(en.errors.linkedPhone));
  });
});
