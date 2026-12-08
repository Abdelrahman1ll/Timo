import { useTranslation } from 'react-i18next';
import { PickerField, Stepper, Toggle, WeekdayPicker, Field } from '../../shared/ui/controls';
import type { LimitForm } from './logic/limitForm';

export function LimitFields({
  form,
  onChange,
  exceptions = true,
}: {
  form: LimitForm;
  onChange: (patch: Partial<LimitForm>) => void;
  /** Whether temporary access can be offered. */
  exceptions?: boolean;
}) {
  const { t } = useTranslation('apps');
  return (
    <>
      <Toggle testID="limit-on" label={t('limitOn')} value={form.limited} onChange={(limited) => onChange({ limited })} />
      {form.limited ? (
        <>
          <Toggle label={t('perDay')} value={form.perDay} onChange={(perDay) => onChange({ perDay })} />
          {form.perDay ? (
            [1, 2, 3, 4, 5, 6, 7].map((day) => (
              <Stepper
                key={day}
                label={t(`common:weekday.${day}`)}
                step={5}
                value={form.dayMinutes[String(day)]}
                editable
                invalidMessage={t('minutesRange', { min: 0, max: 1440 })}
                onChange={(v) => onChange({ dayMinutes: { ...form.dayMinutes, [String(day)]: v } })}
              />
            ))
          ) : (
            <Stepper
              testID="limit-minutes"
              label={t('minutes')}
              step={5}
              min={5}
              max={1440}
              editable
              invalidMessage={t('minutesRange', { min: 5, max: 1440 })}
              value={form.minutes}
              onChange={(minutes) => onChange({ minutes })}
            />
          )}
        </>
      ) : null}
      <Toggle testID="limit-schedule" label={t('schedule')} value={form.scheduled} onChange={(scheduled) => onChange({ scheduled })} />
      {form.scheduled ? (
        <>
          <PickerField mode="time" label={t('from')} value={form.start} onChange={(v) => v && onChange({ start: v })} />
          <PickerField mode="time" label={t('until')} value={form.end} onChange={(v) => v && onChange({ end: v })} />
          <Field label={t('days')}>
            <WeekdayPicker value={form.days} onChange={(days) => onChange({ days })} />
          </Field>
        </>
      ) : null}
      {exceptions ? <Toggle label={t('exceptions')} value={form.allowExceptions} onChange={(allowExceptions) => onChange({ allowExceptions })} /> : null}
      {exceptions && form.allowExceptions ? (
        <>
          <Stepper label={t('exceptionMinutes')} min={1} max={60} value={form.exceptionMinutes} onChange={(exceptionMinutes) => onChange({ exceptionMinutes })} />
          <Stepper label={t('exceptionCount')} min={1} max={20} value={form.maxExceptionsPerDay} onChange={(maxExceptionsPerDay) => onChange({ maxExceptionsPerDay })} />
        </>
      ) : null}
    </>
  );
}
