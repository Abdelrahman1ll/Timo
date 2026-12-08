import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import type { AppConfig, AppGroup, Limit } from '../../shared/api/types';
import { space } from '../../shared/theme/tokens';
import { Button, Chip, Field, Input, Toggle } from '../../shared/ui/controls';
import { Notice } from '../../shared/ui/feedback';
import { LimitFields } from './LimitFields';
import { hasRule, toForm, type LimitForm } from './logic/limitForm';
import type { Target } from './logic/useApps';

const wrap = { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs } as const;

/** Edits one controlled app or one group, together with its limit. */
export function TargetEditor({
  target,
  limit,
  apps,
  groups,
  onSave,
  onRemove,
  busy = false,
  failure,
}: {
  target: Target;
  limit?: Limit;
  apps: AppConfig[];
  groups: AppGroup[];
  onSave: (target: Target, form: LimitForm | null, members: string[]) => void | Promise<boolean>;
  onRemove: (target: Target) => void | Promise<boolean>;
  busy?: boolean;
  failure?: string | null;
}) {
  const { t } = useTranslation('apps');
  const [draft, setDraft] = useState(target);
  const [useLimit, setUseLimit] = useState(!!limit || (target.kind === 'app' && target.isNew));
  const [form, setForm] = useState(() => toForm(limit));
  const [members, setMembers] = useState(() => (target.kind === 'group' ? apps.filter((a) => a.groupId === target.group.id).map((a) => a.id) : []));
  const [error, setError] = useState<string | null>(null);

  const save = () => {
    if (draft.kind === 'group' && !draft.group.name.trim()) return setError(t('groupName'));
    if (useLimit && !hasRule(form)) return setError(t('needRule'));
    onSave(draft, useLimit ? form : null, members);
  };

  return (
    <View pointerEvents={busy ? 'none' : 'auto'} style={{ gap: space.lg }}>
      {draft.kind === 'app' ? (
        <>
          <Input label={t('name')} value={draft.app.displayName} onChangeText={(displayName) => setDraft({ ...draft, app: { ...draft.app, displayName } })} />
          <Toggle testID="block-in-focus" label={t('blockInFocus')} value={draft.app.blockInFocus} onChange={(blockInFocus) => setDraft({ ...draft, app: { ...draft.app, blockInFocus } })} />
          {groups.length ? (
            <Field label={t('group')}>
              <View style={wrap}>
                {[null, ...groups].map((g) => (
                  <Chip key={g?.id ?? 'none'} label={g?.name ?? t('noGroup')} selected={draft.app.groupId === (g?.id ?? null)} onPress={() => setDraft({ ...draft, app: { ...draft.app, groupId: g?.id ?? null } })} />
                ))}
              </View>
            </Field>
          ) : null}
        </>
      ) : (
        <>
          <Input testID="group-name" label={t('groupName')} value={draft.group.name} onChangeText={(name) => setDraft({ ...draft, group: { ...draft.group, name } })} />
          <Field label={t('members')}>
            <View style={wrap}>
              {apps.map((a) => (
                <Chip key={a.id} label={a.displayName} selected={members.includes(a.id)} onPress={() => setMembers((m) => (m.includes(a.id) ? m.filter((x) => x !== a.id) : [...m, a.id]))} />
              ))}
            </View>
          </Field>
        </>
      )}
      <Toggle testID="use-limit" label={t('limit')} value={useLimit} onChange={setUseLimit} />
      {useLimit ? <LimitFields form={form} onChange={(patch) => setForm((f) => ({ ...f, ...patch }))} /> : null}
      {error ? <Notice tone="coral" message={error} /> : null}
      {failure ? <Notice testID="target-save-error" tone="coral" message={failure} /> : null}
      <Button label={t('common:save')} onPress={save} loading={busy} testID="target-save" />
      {!target.isNew ? <Button kind="danger" label={t('remove')} onPress={() => void onRemove(target)} loading={busy} testID="target-remove" /> : null}
    </View>
  );
}
