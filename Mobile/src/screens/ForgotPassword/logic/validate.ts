export type ResetField = 'email' | 'code' | 'password' | 'confirm';
export type ResetErrors = Partial<Record<ResetField, 'email' | 'code' | 'password' | 'mismatch'>>;

export const validEmail = (email: string) => /^\S+@\S+\.\S+$/.test(email.trim());

export function validateEmail(email: string): ResetErrors {
  return validEmail(email) ? {} : { email: 'email' };
}

export function validateReset(values: { code: string; password: string; confirm: string }): ResetErrors {
  const errors: ResetErrors = {};
  if (!/^\d{6}$/.test(values.code.trim())) errors.code = 'code';
  if (values.password.length < 8) errors.password = 'password';
  else if (values.confirm !== values.password) errors.confirm = 'mismatch';
  return errors;
}
