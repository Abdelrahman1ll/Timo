import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Platform } from 'react-native';
import { wellbeing } from '../../../../modules/timo-wellbeing';
import type { AppConfig, AppGroup, Limit } from '../../../shared/api/types';
import { useDeviceUsage } from '../../../shared/hooks/useUsage';
import { newId } from '../../../shared/services/device';
import { useAppSelector, useFormCommit, useView, type FormCommitOperation } from '../../../shared/store/hooks';
import { categoryColors } from '../../../shared/theme/tokens';
import { toRules, type LimitForm } from './limitForm';

export type Target = { kind: 'app'; app: AppConfig; isNew: boolean } | { kind: 'group'; group: AppGroup; isNew: boolean };

export function useApps() {
  const { t } = useTranslation('apps');
  const view = useView();
  const formCommit = useFormCommit();
  const deviceId = useAppSelector((s) => s.session.deviceId);
  const [search, setSearch] = useState('');
  const [target, setTarget] = useState<Target | null>(null);
  const [targetKey, setTargetKey] = useState<string | null>(null);
  const [newLimitId, setNewLimitId] = useState<string | null>(null);
  // Only the installed list is needed here, so the usage window is empty.
  const device = useDeviceUsage(0, 0);
  const platform = Platform.OS === 'ios' ? ('IOS' as const) : ('ANDROID' as const);

  const draft = (appIdentifier: string, displayName: string, category: string | null): AppConfig => ({
    id: newId(),
    deviceId: platform === 'IOS' ? deviceId : null,
    platform,
    appIdentifier,
    displayName: displayName.slice(0, 120),
    category,
    isControlled: true,
    blockInFocus: false,
    groupId: null,
  });

  const controlled = view.applications.filter((a) => a.platform === platform);
  // These rules belong to the parent. They are intentionally separate from a
  // child's personal limits and cannot be edited or removed from this screen.
  const parentRules = (view.restrictions ?? []).filter((rule) => rule.appIdentifier !== '*');
  const isParentManaged = (identifier: string) => parentRules.some((rule) => rule.appIdentifier === identifier);
  const known = new Set(controlled.map((a) => a.appIdentifier));
  const query = search.trim().toLowerCase();

  const limitFor = (t: Target): Limit | undefined =>
    view.limits.find((l) => (t.kind === 'app' ? l.applicationId === t.app.id : l.groupId === t.group.id));

  const open = (next: Target) => {
    formCommit.clearFailure();
    setTarget(next);
    setTargetKey(newId());
    setNewLimitId(newId());
  };

  const close = () => {
    if (targetKey) formCommit.discard([`${targetKey}:target`, `${targetKey}:limit`, `${targetKey}:delete`]);
    formCommit.clearFailure();
    setTarget(null);
    setTargetKey(null);
    setNewLimitId(null);
  };

  /** Saves the app or group, then creates, updates or removes its limit. */
  const save = async (next: Target, form: LimitForm | null, members: string[]) => {
    if (!targetKey || !newLimitId) return false;
    const operations: FormCommitOperation[] = [];
    if (next.kind === 'app') {
      operations.push({ key: `${targetKey}:target`, op: { type: 'app.save', app: next.app } });
    } else {
      operations.push({ key: `${targetKey}:target`, op: { type: 'group.save', group: next.group, applicationIds: members, isNew: next.isNew } });
    }
    const existing = limitFor(next);
    if (form) {
      operations.push({
        key: `${targetKey}:limit`,
        op: {
          type: 'limit.save',
          isNew: !existing,
          limit: {
            id: existing?.id ?? newLimitId,
            scope: next.kind === 'app' ? 'APP' : 'GROUP',
            applicationId: next.kind === 'app' ? next.app.id : null,
            groupId: next.kind === 'group' ? next.group.id : null,
            ...toRules(form),
          },
        },
      });
    } else if (existing) {
      operations.push({ key: `${targetKey}:limit`, op: { type: 'limit.delete', id: existing.id } });
    }
    const saved = await formCommit.submit(operations);
    if (saved) {
      setTarget(null);
      setTargetKey(null);
      setNewLimitId(null);
    }
    return saved;
  };

  return {
    platform,
    canList: wellbeing.canReadUsage,
    hasAccess: device.granted,
    search,
    setSearch,
    controlled: controlled.filter((app) => !isParentManaged(app.appIdentifier)),
    parentRules,
    isParentManaged,
    groups: view.groups,
    installed: device.apps
      // Parent-managed apps have their own locked section. They must never be
      // presented as unselected apps that the child could configure.
      .filter((a) => !known.has(a.packageName) && !isParentManaged(a.packageName) && (!query || a.label.toLowerCase().includes(query)))
      .sort((a, b) => a.label.localeCompare(b.label)),
    icons: Object.fromEntries(device.apps.map((a) => [a.packageName, a.icon])),
    target,
    busy: formCommit.busy,
    failure: formCommit.failure,
    limitFor,
    open,
    close,
    openInstalled: (packageName: string, label: string, category: string | null) =>
      open({ kind: 'app', app: draft(packageName, label, category), isNew: true }),
    newGroup: (name = '') =>
      open({ kind: 'group', isNew: true, group: { id: newId(), name, color: categoryColors[view.groups.length % categoryColors.length] } }),
    pickIos: async () => {
      const selection = await wellbeing.pickApps(newId(), t('pickIos'));
      if (!selection || selection.applications + selection.categories === 0) return;
      const app = draft(`ios:selection:${selection.selectionId}`, t('pickIosName', { count: controlled.length + 1 }), null);
      open({ kind: 'app', app, isNew: true });
    },
    save: async (next: Target, form: LimitForm | null, members: string[]) => {
      if (next.kind === 'app' && isParentManaged(next.app.appIdentifier)) return false;
      return save(next, form, members);
    },
    remove: async (current: Target) => {
      if (!targetKey || (current.kind === 'app' && isParentManaged(current.app.appIdentifier))) return false;
      const removed = await formCommit.submit([{
        key: `${targetKey}:delete`,
        op: current.kind === 'app' ? { type: 'app.delete', id: current.app.id } : { type: 'group.delete', id: current.group.id },
      }]);
      if (removed) {
        setTarget(null);
        setTargetKey(null);
        setNewLimitId(null);
      }
      return removed;
    },
  };
}
