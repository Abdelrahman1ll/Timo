import { useState } from 'react';
import type { Habit } from '../../../shared/api/types';
import { addDays, dateRange } from '../../../shared/domain/dates';
import { habitProgress } from '../../../shared/domain/progress';
import { useNow } from '../../../shared/hooks/useNow';
import { newId } from '../../../shared/services/device';
import { useCommit, useView } from '../../../shared/store/hooks';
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
  const { today } = useNow();
  const [editing, setEditing] = useState<{ habit: HabitDraft; isNew: boolean } | null>(null);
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
    create: () => setEditing({ habit: emptyHabit(newId(), today), isNew: true }),
    edit: ({ records: _, ...habit }: Habit) => setEditing({ habit, isNew: false }),
    close: () => setEditing(null),
    save: (habit: HabitDraft) => {
      commit({ type: 'habit.save', habit: { ...habit, title: habit.title.trim() }, isNew: editing?.isNew ?? true });
      setEditing(null);
    },
    remove: (id: string) => {
      commit({ type: 'habit.delete', id });
      setEditing(null);
    },
    log: (habit: Habit, by: 1 | -1) =>
      commit({ type: 'habit.record', id: habit.id, date: today, count: Math.max(0, countOn(habit, today) + by) }),
  };
}
