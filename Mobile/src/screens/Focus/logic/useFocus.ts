import { useState } from 'react';
import { Linking, Platform } from 'react-native';
import { api } from '../../../shared/api/api';
import { addDays } from '../../../shared/domain/dates';
import { useNow } from '../../../shared/hooks/useNow';
import { useCapabilities } from '../../../shared/hooks/useUsage';
import { cancelFocusEnd } from '../../../shared/notifications/scheduler';
import { newId } from '../../../shared/services/device';
import { dataActions } from '../../../shared/store/data';
import { useAppDispatch, useAppSelector, useCommit, useView } from '../../../shared/store/hooks';
import { wellbeing } from '../../../../modules/timo-wellbeing';
import { sessionRecord, startFocus, suggestedBreak } from './session';

export function useFocus() {
  const view = useView();
  const commit = useCommit();
  const dispatch = useAppDispatch();
  const focus = useAppSelector((s) => s.data.focus);
  const { now, today } = useNow(focus ? 500 : 60_000);
  const stats = api.useFocusStatsQuery(today);
  const history = api.useFocusSessionsQuery({ from: addDays(today, -30), to: today });
  const { capabilities } = useCapabilities();
  const [minutes, setMinutes] = useState(view.settings.focusMinutes);
  const [custom, setCustom] = useState(![25, 50, 90].includes(view.settings.focusMinutes));
  // Until one is chosen, the break follows the length of the session.
  const [chosenBreak, setBreakMinutes] = useState<number | null>(null);
  const breakMinutes =
    chosenBreak ?? (minutes === view.settings.focusMinutes ? view.settings.shortBreakMinutes : suggestedBreak(minutes));
  const [airplane, setAirplane] = useState(false);
  const blocked = view.applications.filter((a) => a.blockInFocus && !view.settings.focusAllowedApps.includes(a.appIdentifier));

  const start = () => {
    const cycle = focus?.completedInCycle ?? 0;
    const long = chosenBreak === null && cycle > 0 && (cycle + 1) % view.settings.sessionsBeforeLong === 0;
    dispatch(
      dataActions.focusChanged(
        startFocus(newId(), minutes, long ? view.settings.longBreakMinutes : breakMinutes, blocked.map((a) => a.appIdentifier), cycle),
      ),
    );
    // Android lets no app switch airplane mode itself, so this opens its switch.
    if (airplane) void Linking.sendIntent('android.settings.AIRPLANE_MODE_SETTINGS').catch(() => {});
  };

  const stop = () => {
    if (focus?.phase === 'focus') commit(sessionRecord(focus, Date.now()));
    dispatch(dataActions.focusChanged(null));
    void cancelFocusEnd();
  };

  return {
    focus,
    remainingMs: focus ? focus.endsAt - Math.max(now.getTime(), focus.startedAt) : 0,
    minutes,
    setMinutes,
    custom,
    setCustom,
    breakMinutes,
    setBreakMinutes,
    airplane,
    setAirplane,
    canOpenAirplane: Platform.OS === 'android',
    blocked,
    canBlock: !wellbeing.isAvailable ? false : !!capabilities?.usageAccess && (!wellbeing.canReadUsage || capabilities.overlay),
    stats: stats.data,
    history: history.data ?? [],
    goal: view.settings.dailyFocusGoalMinutes,
    start,
    stop,
  };
}
