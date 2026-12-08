import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDispatch, useSelector } from 'react-redux';
import type { Op } from '../offline/ops';
import { flushOutbox, isOutboxInFlight } from '../offline/flush';
import { newId } from '../services/device';
import { dataActions, selectView } from './data';
import type { AppDispatch, RootState } from './store';

export const useAppDispatch = useDispatch.withTypes<AppDispatch>();
export const useAppSelector = useSelector.withTypes<RootState>();

export const useView = () => useAppSelector(selectView);

/** Applies a change locally at once and sends it as soon as the server is reachable. */
export function useCommit() {
  const dispatch = useAppDispatch();
  return useCallback(
    (op: Op) => {
      dispatch(dataActions.enqueued({ key: newId(), op }));
      void dispatch(flushOutbox());
    },
    [dispatch],
  );
}

export interface FormCommitOperation {
  key: string;
  op: Op;
}

function retryAfterAcceptedCreate(op: Op): Op {
  switch (op.type) {
    case 'task.save':
      return { ...op, isNew: false };
    case 'habit.save':
      return { ...op, isNew: false };
    case 'item.save':
      return { ...op, isNew: false };
    case 'group.save':
      return { ...op, isNew: false };
    case 'limit.save':
      return { ...op, isNew: false };
    case 'routine.create':
      return { type: 'routine.update', id: op.routine.id, patch: { name: op.routine.name } };
    default:
      return op;
  }
}

/** Keeps form submissions open until their queued operation is confirmed by the server. */
export function useFormCommit() {
  const dispatch = useAppDispatch();
  const { t } = useTranslation();
  const active = useRef(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const submit = useCallback(
    async (operations: FormCommitOperation[]) => {
      if (active.current) return false;
      active.current = true;
      setBusy(true);
      setFailure(null);
      try {
        for (const { key, op } of operations) {
          const result = await dispatch(async (innerDispatch, getState) => {
            const state = getState();
            if (state.session.status !== 'signedIn') return { ok: false, message: t('common:saveFailed') };

            const completed = state.data.completed.find((entry) => entry.key === key);
            if (completed && JSON.stringify(completed.op) === JSON.stringify(op)) return { ok: true, message: null };
            if (isOutboxInFlight(key)) return { ok: false, message: t('common:savePending') };

            const nextOp = completed ? retryAfterAcceptedCreate(op) : op;
            innerDispatch(dataActions.enqueued({ key, op: nextOp }));
            await innerDispatch(flushOutbox());

            const latest = getState();
            const rejected = latest.data.rejectedOps.find((entry) => entry.key === key);
            if (rejected) return { ok: false, message: rejected.message };

            const accepted = latest.data.completed.find((entry) => entry.key === key);
            if (accepted && JSON.stringify(accepted.op) === JSON.stringify(nextOp)) return { ok: true, message: null };

            const pending = latest.data.outbox.find((entry) => entry.key === key);
            return {
              ok: false,
              message: pending?.failure || t('common:saveFailed'),
            };
          });
          if (!result.ok) {
            setFailure(result.message);
            return false;
          }
        }
        return true;
      } catch {
        setFailure(t('common:saveFailed'));
        return false;
      } finally {
        active.current = false;
        setBusy(false);
      }
    },
    [dispatch, t],
  );

  const discard = useCallback((keys: string[]) => dispatch(dataActions.discarded(keys)), [dispatch]);
  const clearFailure = useCallback(() => setFailure(null), []);

  return { submit, discard, clearFailure, busy, failure };
}
