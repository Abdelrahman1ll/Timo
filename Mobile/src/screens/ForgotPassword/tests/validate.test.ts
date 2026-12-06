import { validateEmail, validateReset } from '../logic/validate';

describe('validateEmail', () => {
  it('accepts an address and refuses anything else', () => {
    expect(validateEmail(' sara@example.com ')).toEqual({});
    expect(validateEmail('sara')).toEqual({ email: 'email' });
  });
});

describe('validateReset', () => {
  const good = { code: '123456', password: 'long-enough', confirm: 'long-enough' };

  it('accepts a six digit code and a matching password', () => {
    expect(validateReset(good)).toEqual({});
  });

  it('wants exactly six digits', () => {
    expect(validateReset({ ...good, code: '12345' })).toEqual({ code: 'code' });
    expect(validateReset({ ...good, code: '12345a' })).toEqual({ code: 'code' });
  });

  it('wants eight characters, repeated the same', () => {
    expect(validateReset({ ...good, password: 'short', confirm: 'short' })).toEqual({ password: 'password' });
    expect(validateReset({ ...good, confirm: 'different-one' })).toEqual({ confirm: 'mismatch' });
  });
});
