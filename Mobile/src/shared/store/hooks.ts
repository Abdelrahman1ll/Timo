import { useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import type { Op } from '../offline/ops';
import { flushOutbox } from '../offline/flush';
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
