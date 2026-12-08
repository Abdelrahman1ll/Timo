import { useState } from 'react';
import type { RoutineItem } from '../../../shared/api/types';
import { weekdayOf } from '../../../shared/domain/dates';
import { useNow } from '../../../shared/hooks/useNow';
import { newId } from '../../../shared/services/device';
import { useCommit, useFormCommit, useView } from '../../../shared/store/hooks';

export type ItemDraft = Omit<RoutineItem, 'completions'>;

export const emptyItem = (id: string, routineId: string): ItemDraft => ({
  id,
  routineId,
  title: '',
  description: null,
  startTime: '07:00',
  endTime: null,
  days: [1, 2, 3, 4, 5, 6, 7],
  reminderOffset: 0,
});

export const validateItem = (item: ItemDraft): 'title' | 'days' | null =>
  !item.title.trim() ? 'title' : !item.days.length ? 'days' : null;

export function useRoutine() {
  const view = useView();
  const commit = useCommit();
  const routineCommit = useFormCommit();
  const itemCommit = useFormCommit();
  const { today } = useNow();
  const [name, setName] = useState('');
  const [createKey, setCreateKey] = useState(() => newId());
  const [editing, setEditing] = useState<{ item: ItemDraft; isNew: boolean; submissionKey: string } | null>(null);
  const weekday = weekdayOf(today);

  return {
    routines: view.routines.map((r) => ({
      ...r,
      items: r.items.map((item) => ({
        ...item,
        today: item.days.includes(weekday),
        done: item.completions.some((c) => c.localDate === today),
      })),
    })),
    name,
    setName,
    createBusy: routineCommit.busy,
    createFailure: routineCommit.failure,
    create: async () => {
      if (!name.trim()) return false;
      const saved = await routineCommit.submit([{
        key: createKey,
        op: { type: 'routine.create', routine: { id: createKey, name: name.trim() } },
      }]);
      if (saved) {
        setName('');
        setCreateKey(newId());
      }
      return saved;
    },
    setActive: (id: string, isActive: boolean) => commit({ type: 'routine.update', id, patch: { isActive } }),
    removeRoutine: (id: string) => commit({ type: 'routine.delete', id }),
    editing,
    itemBusy: itemCommit.busy,
    itemFailure: itemCommit.failure,
    addItem: (routineId: string) => {
      itemCommit.clearFailure();
      setEditing({ item: emptyItem(newId(), routineId), isNew: true, submissionKey: newId() });
    },
    editItem: ({ completions: _, ...item }: RoutineItem & { today?: boolean; done?: boolean }) => {
      const { today: _t, done: _d, ...draft } = item as ItemDraft & { today?: boolean; done?: boolean };
      itemCommit.clearFailure();
      setEditing({ item: draft, isNew: false, submissionKey: newId() });
    },
    close: () => {
      if (editing) itemCommit.discard([editing.submissionKey, `${editing.submissionKey}:delete`]);
      itemCommit.clearFailure();
      setEditing(null);
    },
    saveItem: async (item: ItemDraft) => {
      if (!editing) return false;
      const saved = await itemCommit.submit([{
        key: editing.submissionKey,
        op: { type: 'item.save', item: { ...item, title: item.title.trim() }, isNew: editing.isNew },
      }]);
      if (saved) setEditing(null);
      return saved;
    },
    removeItem: async (id: string) => {
      if (!editing) return false;
      const removed = await itemCommit.submit([{ key: `${editing.submissionKey}:delete`, op: { type: 'item.delete', id } }]);
      if (removed) setEditing(null);
      return removed;
    },
    toggle: (id: string, completed: boolean) => commit({ type: 'item.complete', id, date: today, completed }),
  };
}
