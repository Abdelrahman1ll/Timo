import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { cancelFocusEnd, scheduleFocusEnd } from '../../../shared/notifications/scheduler';
import { dataActions } from '../../../shared/store/data';
import { useAppDispatch, useAppSelector, useCommit, useView } from '../../../shared/store/hooks';
import { advance } from './session';

/**
 * Mounted once at the root: finishes sessions whose time is up on any screen and
 * keeps the end-of-phase alarm matched to the running phase.
 */
export function useFocusWatcher() {
  const dispatch = useAppDispatch();
  const commit = useCommit();
  const { t } = useTranslation();
  const focus = useAppSelector((s) => s.data.focus);
  const { soundEnabled, vibrationEnabled } = useView().settings;

  useEffect(() => {
    if (!focus) return;
    const tick = () => {
      const next = advance(focus, Date.now());
      if (next.focus === focus) return;
      if (next.record) commit(next.record);
      dispatch(dataActions.focusChanged(next.focus));
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [focus, commit, dispatch]);

  useEffect(() => {
    if (!focus || focus.endsAt <= Date.now()) return;
    const key = focus.phase === 'focus' ? ['title', 'body'] : ['breakTitle', 'breakBody'];
    void scheduleFocusEnd(focus.endsAt, t(`common:focusDone.${key[0]}`), t(`common:focusDone.${key[1]}`), {
      soundEnabled,
      vibrationEnabled,
    });
  }, [focus, soundEnabled, vibrationEnabled, t]);

  return { cancelAlarm: cancelFocusEnd };
}
