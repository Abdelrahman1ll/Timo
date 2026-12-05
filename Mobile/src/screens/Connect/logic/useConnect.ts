import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../../shared/api/api';
import { errorMessage } from '../../../shared/api/baseQuery';
import { scannedCode, typedCode } from './code';

export function useConnect() {
  const { t } = useTranslation('connect');
  const status = api.usePairingStatusQuery();
  const [requestPairing, requestState] = api.useRequestPairingMutation();
  const [cancelPairing] = api.useCancelPairingMutation();
  const [input, setInput] = useState('');
  const [scanning, setScanning] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const sending = useRef(false);

  const attempt = async (action: () => Promise<unknown>) => {
    setFailure(null);
    try {
      await action();
    } catch (error) {
      setFailure(errorMessage(error) ?? t('failed'));
    }
  };

  const send = async (code: string) => {
    // The camera reports the same code many times a second.
    if (sending.current) return;
    sending.current = true;
    await attempt(() => requestPairing(code).unwrap());
    sending.current = false;
  };

  return {
    state: status.data,
    offline: status.isError,
    input,
    setInput,
    scanning,
    setScanning,
    busy: requestState.isLoading,
    failure,
    submit: async () => {
      const code = typedCode(input);
      if (!code) return setFailure(t('invalid'));
      await send(code);
    },
    scanned: async (data: string) => {
      setScanning(false);
      const code = scannedCode(data);
      if (!code) return setFailure(t('notOurs'));
      await send(code);
    },
    cancel: (id: string) => attempt(() => cancelPairing(id).unwrap()),
  };
}
