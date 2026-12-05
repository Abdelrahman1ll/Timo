import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api } from '../../../shared/api/api';
import { errorMessage } from '../../../shared/api/baseQuery';
import type { ParentRule } from '../../../shared/api/types';
import { useNow } from '../../../shared/hooks/useNow';
import { toggled, toRule, type RuleDraft } from './draft';

export interface Target {
  appIdentifier: string;
  name: string;
  rule: ParentRule | null;
}

export function useChildControl() {
  const { t } = useTranslation('childControl');
  const { id: childId = '' } = useLocalSearchParams<{ id?: string }>();
  // The phone reports as it syncs; look again while the page stays open.
  const query = api.useChildControlQuery(childId, { skip: !childId, pollingInterval: 30_000 });
  const [setRule, saving] = api.useSetParentRuleMutation();
  const [removeRule] = api.useRemoveParentRuleMutation();
  const [search, setSearch] = useState('');
  const [target, setTarget] = useState<Target | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const { today } = useNow();

  const attempt = async (action: () => Promise<unknown>) => {
    setFailure(null);
    try {
      await action();
      return true;
    } catch (error) {
      setFailure(errorMessage(error) ?? t('failed'));
      return false;
    }
  };

  const apply = (next: ReturnType<typeof toRule>, current: ParentRule | null) =>
    attempt(async () => {
      if (next) await setRule({ childId, rule: next }).unwrap();
      else if (current) await removeRule({ childId, ruleId: current.id }).unwrap();
    });

  const wanted = search.trim().toLowerCase();
  const data = query.data;
  return {
    data,
    offline: query.isError,
    apps: (data?.apps ?? []).filter((app) => app.displayName.toLowerCase().includes(wanted)),
    today,
    search,
    setSearch,
    target,
    open: (next: Target) => {
      setFailure(null);
      setTarget(next);
    },
    close: () => setTarget(null),
    openTasks: () => router.push({ pathname: '/child-tasks', params: { id: childId } }),
    openLive: () => router.push({ pathname: '/live-view', params: { id: childId } }),
    busy: saving.isLoading,
    failure,
    toggleBlock: (appIdentifier: string, rule: ParentRule | null) => apply(toggled(appIdentifier, rule), rule),
    save: async (draft: RuleDraft) => {
      if (!target) return;
      const next = toRule(target.appIdentifier, draft);
      if (!next) return setFailure(t('needRule'));
      if (await apply(next, target.rule)) setTarget(null);
    },
    clear: async () => {
      if (target && (await apply(null, target.rule))) setTarget(null);
    },
  };
}
