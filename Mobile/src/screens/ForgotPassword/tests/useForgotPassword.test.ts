import { act, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import { renderLogic, signedOutStore } from '../../../shared/testing/app';
import en from '../locales/en';
import { useForgotPassword } from '../logic/useForgotPassword';

const reply = (status: number) => jest.fn(async () => new Response(status === 204 ? null : JSON.stringify({ message: 'x' }), { status }));
const original = global.fetch;
afterEach(() => {
  global.fetch = original;
});

describe('useForgotPassword', () => {
  it('checks the email before asking the server', async () => {
    const { result } = await renderLogic(useForgotPassword, signedOutStore());
    await act(async () => result.current.sendCode());
    expect(result.current.errors).toEqual({ email: 'email' });
    expect(global.fetch).not.toHaveBeenCalled();
    expect(result.current.step).toBe('email');
  });

  it('says so when the server cannot be reached', async () => {
    const { result } = await renderLogic(useForgotPassword, signedOutStore());
    await act(async () => result.current.setEmail('sara@example.com'));
    await act(async () => result.current.sendCode());
    await waitFor(() => expect(result.current.failure).toBe(en.errors.network));
    expect(result.current.step).toBe('email');
  });

  it('moves on to the code once it was sent, whatever the email', async () => {
    global.fetch = reply(204) as unknown as typeof fetch;
    const { result } = await renderLogic(useForgotPassword, signedOutStore());
    await act(async () => result.current.setEmail('sara@example.com'));
    await act(async () => result.current.sendCode());
    await waitFor(() => expect(result.current.step).toBe('code'));
    expect(result.current.notice).toBe(en.sent);
  });

  it('keeps only digits of the code, six at most', async () => {
    const { result } = await renderLogic(useForgotPassword, signedOutStore());
    await act(async () => result.current.setCode('12 34-56789'));
    expect(result.current.code).toBe('123456');
  });

  it('changes the password and finishes', async () => {
    global.fetch = reply(204) as unknown as typeof fetch;
    const { result } = await renderLogic(useForgotPassword, signedOutStore());
    await act(async () => result.current.setEmail('sara@example.com'));
    await act(async () => result.current.sendCode());
    await waitFor(() => expect(result.current.step).toBe('code'));
    await act(async () => {
      result.current.setCode('123456');
      result.current.setPassword('new-password-1');
      result.current.setConfirm('new-password-1');
    });
    await act(async () => result.current.submit());
    await waitFor(() => expect(result.current.step).toBe('done'));
    const [request] = (global.fetch as jest.Mock).mock.calls.at(-1) as [Request];
    expect(request.url).toMatch(/\/auth\/reset-password$/);
    expect(await request.text()).toBe(JSON.stringify({ email: 'sara@example.com', code: '123456', password: 'new-password-1' }));
    await act(async () => result.current.finish());
    expect(router.back).toHaveBeenCalled();
  });

  it('explains a wrong code', async () => {
    global.fetch = reply(204) as unknown as typeof fetch;
    const { result } = await renderLogic(useForgotPassword, signedOutStore());
    await act(async () => result.current.setEmail('sara@example.com'));
    await act(async () => result.current.sendCode());
    await waitFor(() => expect(result.current.step).toBe('code'));
    global.fetch = reply(400) as unknown as typeof fetch;
    await act(async () => {
      result.current.setCode('000000');
      result.current.setPassword('new-password-1');
      result.current.setConfirm('new-password-1');
    });
    await act(async () => result.current.submit());
    await waitFor(() => expect(result.current.failure).toBe(en.errors.wrongCode));
    expect(result.current.step).toBe('code');
  });
});
