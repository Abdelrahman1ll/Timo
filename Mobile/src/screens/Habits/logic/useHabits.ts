import { useState } from 'react';
import type { Habit } from '../../../shared/api/types';
import { addDays, dateRange } from '../../../shared/domain/dates';
import { habitProgress } from '../../../shared/domain/progress';
import { useNow } from '../../../shared/hooks/useNow';
import { newId } from '../../../shared/services/device';
import { useCommit, useFormCommit, useView } from '../../../shared/store/hooks';
import { categoryColors } from '../../../shared/theme/tokens';

export type HabitDraft = Omit<Habit, 'records'>;

export const emptyHabit = (id: string, today: string): HabitDraft => ({
  id,
  title: '',
  description: null,
  color: categoryColors[1],
  frequency: 'DAILY',
  days: [1, 2, 3, 4, 5, 6, 7],
  targetCount: 1,
  reminderTime: null,
  startDate: today,
});

export const validateHabit = (habit: HabitDraft): 'title' | 'days' | null =>
  !habit.title.trim() ? 'title' : habit.frequency === 'DAILY' && !habit.days.length ? 'days' : null;

export function useHabits() {
  const view = useView();
  const commit = useCommit();
  const formCommit = useFormCommit();
  const { today } = useNow();
  const [editing, setEditing] = useState<{ habit: HabitDraft; isNew: boolean; submissionKey: string } | null>(null);
  const window = dateRange(addDays(today, -34), today);

  const countOn = (habit: Habit, date: string) => habit.records.find((r) => r.localDate === date)?.count ?? 0;

  return {
    habits: view.habits.map((habit) => ({
      habit,
      progress: habitProgress(habit, today, view.settings.weekStartsOn),
      today: countOn(habit, today),
      history: window.map((date) => ({
        date,
        ratio: habit.frequency === 'DAILY' ? Math.min(1, countOn(habit, date) / habit.targetCount) : countOn(habit, date) ? 1 : 0,
      })),
    })),
    editing,
    busy: formCommit.busy,
    failure: formCommit.failure,
    create: () => {
      formCommit.clearFailure();
      setEditing({ habit: emptyHabit(newId(), today), isNew: true, submissionKey: newId() });
    },
    edit: ({ records: _, ...habit }: Habit) => {
      formCommit.clearFailure();
      setEditing({ habit, isNew: false, submissionKey: newId() });
    },
    close: () => {
      if (editing) formCommit.discard([editing.submissionKey, `${editing.submissionKey}:delete`]);
      formCommit.clearFailure();
      setEditing(null);
    },
    save: async (habit: HabitDraft) => {
      if (!editing) return false;
      const saved = await formCommit.submit([{
        key: editing.submissionKey,
        op: { type: 'habit.save', habit: { ...habit, title: habit.title.trim() }, isNew: editing.isNew },
      }]);
      if (saved) setEditing(null);
      return saved;
    },
    remove: async (id: string) => {
      if (!editing) return false;
      const removed = await formCommit.submit([{ key: `${editing.submissionKey}:delete`, op: { type: 'habit.delete', id } }]);
      if (removed) setEditing(null);
      return removed;
    },
    log: (habit: Habit, by: 1 | -1) =>
      commit({ type: 'habit.record', id: habit.id, date: today, count: Math.max(0, countOn(habit, today) + by) }),
  };
}
