import { useState } from 'react';
import type { RoutineItem } from '../../../shared/api/types';
import { weekdayOf } from '../../../shared/domain/dates';
import { useNow } from '../../../shared/hooks/useNow';
import { newId } from '../../../shared/services/device';
import { useCommit, useView } from '../../../shared/store/hooks';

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
  const { today } = useNow();
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<{ item: ItemDraft; isNew: boolean } | null>(null);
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
    create: () => {
      if (!name.trim()) return;
      commit({ type: 'routine.create', routine: { id: newId(), name: name.trim() } });
      setName('');
    },
    setActive: (id: string, isActive: boolean) => commit({ type: 'routine.update', id, patch: { isActive } }),
    removeRoutine: (id: string) => commit({ type: 'routine.delete', id }),
    editing,
    addItem: (routineId: string) => setEditing({ item: emptyItem(newId(), routineId), isNew: true }),
    editItem: ({ completions: _, ...item }: RoutineItem & { today?: boolean; done?: boolean }) => {
      const { today: _t, done: _d, ...draft } = item as ItemDraft & { today?: boolean; done?: boolean };
      setEditing({ item: draft, isNew: false });
    },
    close: () => setEditing(null),
    saveItem: (item: ItemDraft) => {
      commit({ type: 'item.save', item: { ...item, title: item.title.trim() }, isNew: editing?.isNew ?? true });
      setEditing(null);
    },
    removeItem: (id: string) => {
      commit({ type: 'item.delete', id });
      setEditing(null);
    },
    toggle: (id: string, completed: boolean) => commit({ type: 'item.complete', id, date: today, completed }),
  };
}
