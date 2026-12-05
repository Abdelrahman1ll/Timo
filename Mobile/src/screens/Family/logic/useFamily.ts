import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../../shared/api/api';
import { errorMessage } from '../../../shared/api/baseQuery';
import { useNow } from '../../../shared/hooks/useNow';

export function useFamily() {
  const { t } = useTranslation('family');
  const family = api.useFamilyQuery();
  const requests = api.usePairingRequestsQuery();
  const [createCode, codeState] = api.useCreatePairingCodeMutation();
  const [decide, decideState] = api.useDecidePairingMutation();
  const [removeChild] = api.useRemoveChildMutation();
  const [failure, setFailure] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const { now } = useNow();

  const attempt = async (action: () => Promise<unknown>) => {
    setFailure(null);
    try {
      await action();
    } catch (error) {
      setFailure(errorMessage(error) ?? t('failed'));
    }
  };

  const invite = codeState.data;
  return {
    children: family.data?.children ?? [],
    requests: requests.data ?? [],
    offline: family.isError,
    invite,
    expired: !!invite && Date.parse(invite.expiresAt) <= now.getTime(),
    creating: codeState.isLoading,
    deciding: decideState.isLoading,
    removing,
    failure,
    createCode: () => attempt(() => createCode().unwrap()),
    decide: (id: string, approve: boolean) => attempt(() => decide({ id, approve }).unwrap()),
    /** Disconnecting takes a second press, so one stray tap cannot do it. */
    remove: async (id: string) => {
      if (removing !== id) return setRemoving(id);
      setRemoving(null);
      await attempt(() => removeChild(id).unwrap());
    },
  };
}
