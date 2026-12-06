import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../../shared/api/api';
import { validateEmail, validateReset, type ResetErrors } from './validate';

export type Step = 'email' | 'code' | 'done';

export function useForgotPassword() {
  const { t } = useTranslation('forgotPassword');
  const [send, sending] = api.useForgotPasswordMutation();
  const [reset, resetting] = api.useResetPasswordMutation();
  const [step, setStep] = useState<Step>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<ResetErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const explain = (error: unknown) => {
    const status = (error as { status?: unknown }).status;
    if (status === 'FETCH_ERROR') return t('errors.network');
    if (status === 400) return t('errors.wrongCode');
    if (status === 429) return t('errors.tooMany');
    return t('errors.generic');
  };

  const sendCode = async () => {
    const found = validateEmail(email);
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length) return;
    try {
      await send({ email: email.trim() }).unwrap();
      setNotice(t('sent'));
      setStep('code');
    } catch (error) {
      setFailure(explain(error));
    }
  };

  const submit = async () => {
    const found = validateReset({ code, password, confirm });
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length) return;
    try {
      await reset({ email: email.trim(), code: code.trim(), password }).unwrap();
      setStep('done');
    } catch (error) {
      setFailure(explain(error));
    }
  };

  return {
    step,
    email,
    code,
    password,
    confirm,
    errors,
    failure,
    notice,
    busy: sending.isLoading || resetting.isLoading,
    setEmail,
    setCode: (value: string) => setCode(value.replace(/\D/g, '').slice(0, 6)),
    setPassword,
    setConfirm,
    sendCode,
    submit,
    useAnotherEmail: () => {
      setStep('email');
      setCode('');
      setErrors({});
      setFailure(null);
      setNotice(null);
    },
    finish: () => router.back(),
  };
}
