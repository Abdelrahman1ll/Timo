import type { Limit, ParentRule } from '../../../shared/api/types';
import { hasRule, toForm, toRules, type LimitForm } from '../../Apps/logic/limitForm';

export interface RuleDraft {
  blocked: boolean;
  form: LimitForm;
}

export function toDraft(rule: ParentRule | null): RuleDraft {
  const form = toForm((rule ?? undefined) as Limit | undefined);
  // A rule that only blocks has no time budget to show.
  return { blocked: rule?.blocked ?? false, form };
}

/** The rule to save, or null when the draft restricts nothing. */
export function toRule(appIdentifier: string, { blocked, form }: RuleDraft) {
  if (!blocked && !hasRule(form)) return null;
  const { dailyMinutes, dayOverrides, blockWindows } = toRules(form);
  return { appIdentifier, blocked, dailyMinutes, dayOverrides, blockWindows, allowExceptions: !blocked && form.allowExceptions, exceptionMinutes: form.exceptionMinutes, maxExceptionsPerDay: form.maxExceptionsPerDay };
}

/** Switches the block on or off while keeping the rest; null when nothing would remain. */
export function toggled(appIdentifier: string, rule: ParentRule | null) {
  const blocked = !rule?.blocked;
  const rest = {
    dailyMinutes: rule?.dailyMinutes ?? null,
    dayOverrides: rule?.dayOverrides ?? null,
    blockWindows: rule?.blockWindows ?? null,
    allowExceptions: rule?.allowExceptions ?? false,
    exceptionMinutes: rule?.exceptionMinutes ?? 5,
    maxExceptionsPerDay: rule?.maxExceptionsPerDay ?? 3,
  };
  if (!blocked && rest.dailyMinutes === null && !rest.dayOverrides && !rest.blockWindows?.length) return null;
  return { appIdentifier, blocked, ...rest };
}
