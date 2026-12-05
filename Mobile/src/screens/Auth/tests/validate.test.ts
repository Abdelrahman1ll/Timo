import { validate } from '../logic/validate';

describe('validate', () => {
  it('asks a new account for a name, an email and eight characters', () => {
    expect(validate('signUp', { name: ' ', email: 'no', password: 'short' })).toEqual({ name: true, email: true, password: true });
    expect(validate('signUp', { name: 'Sara', email: 'sara@example.com', password: 'long-enough' })).toEqual({});
  });

  it('only requires some password to sign in', () => {
    expect(validate('signIn', { name: '', email: 'sara@example.com', password: 'x' })).toEqual({});
    expect(validate('signIn', { name: '', email: 'sara@example.com', password: '' })).toEqual({ password: true });
  });
});
