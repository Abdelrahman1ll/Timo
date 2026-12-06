export type Mode = 'signIn' | 'signUp';

export interface AuthValues {
  name: string;
  email: string;
  password: string;
  confirmPassword: string;
}

export type AuthErrors = Partial<Record<keyof AuthValues, true>>;

export function validate(mode: Mode, values: AuthValues): AuthErrors {
  const errors: AuthErrors = {};
  if (mode === 'signUp' && !values.name.trim()) errors.name = true;
  if (!/^\S+@\S+\.\S+$/.test(values.email.trim())) errors.email = true;
  if (mode === 'signUp' ? values.password.length < 8 : !values.password) errors.password = true;
  if (mode === 'signUp' && values.confirmPassword !== values.password) errors.confirmPassword = true;
  return errors;
}
