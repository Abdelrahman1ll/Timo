import { useTranslation } from 'react-i18next';
import { addDays, splitMinutes } from '../../../shared/domain/dates';

export type Period = 'day' | 'week' | 'month';

export const LENGTH: Record<Period, number> = { day: 1, week: 7, month: 30 };

/** The period `back` steps before the one ending today. */
export function rangeOf(period: Period, today: string, back: number) {
  const to = addDays(today, -back * LENGTH[period]);
  return { from: addDays(to, 1 - LENGTH[period]), to };
}

/** Formats seconds of use as the app writes durations. */
export function useDuration() {
  const { t } = useTranslation();
  return (seconds: number) => {
    const minutes = Math.round(seconds / 60);
    return minutes >= 60 ? t('common:duration', splitMinutes(minutes)) : t('common:minutesShort', { count: minutes });
  };
}
