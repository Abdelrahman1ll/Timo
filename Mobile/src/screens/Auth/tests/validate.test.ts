import { validate } from '../logic/validate';

describe('validate', () => {
  it('asks a new account for a name, an email, eight characters, and matching confirmation', () => {
    expect(validate('signUp', { name: ' ', email: 'no', password: 'short', confirmPassword: 'other' })).toEqual({
      name: true,
      email: true,
      password: true,
      confirmPassword: true,
    });
    expect(validate('signUp', { name: 'Sara', email: 'sara@example.com', password: 'long-enough', confirmPassword: 'different' })).toEqual({
      confirmPassword: true,
    });
    expect(validate('signUp', { name: 'Sara', email: 'sara@example.com', password: 'long-enough', confirmPassword: 'long-enough' })).toEqual({});
  });

  it('only requires some password to sign in', () => {
    expect(validate('signIn', { name: '', email: 'sara@example.com', password: 'x', confirmPassword: '' })).toEqual({});
    expect(validate('signIn', { name: '', email: 'sara@example.com', password: '', confirmPassword: '' })).toEqual({ password: true });
  });
});
