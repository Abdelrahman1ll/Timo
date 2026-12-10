import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ParentRule } from '../../shared/api/types';
import { Button, Toggle } from '../../shared/ui/controls';
import { Notice } from '../../shared/ui/feedback';
import { LimitFields } from '../Apps/LimitFields';
import { toDraft, type RuleDraft } from './logic/draft';

export function RuleEditor({
  rule,
  busy,
  failure,
  onSave,
  onClear,
}: {
  rule: ParentRule | null;
  busy: boolean;
  failure: string | null;
  onSave: (draft: RuleDraft) => void;
  onClear: () => void;
}) {
  const { t } = useTranslation('childControl');
  const [draft, setDraft] = useState(() => toDraft(rule));
  return (
    <>
      <Toggle testID="block-all" label={t('blockAll')} value={draft.blocked} onChange={(blocked) => setDraft({ ...draft, blocked })} />
      {!draft.blocked ? (
        <LimitFields exceptions={false} form={draft.form} onChange={(patch) => setDraft((d) => ({ ...d, form: { ...d.form, ...patch } }))} />
      ) : null}
      {failure ? <Notice testID="rule-failure" tone="coral" message={failure} /> : null}
      <Button testID="rule-save" label={t('save')} loading={busy} onPress={() => onSave(draft)} />
      {rule ? <Button testID="rule-clear" kind="danger" label={t('clear')} onPress={onClear} /> : null}
    </>
  );
}
