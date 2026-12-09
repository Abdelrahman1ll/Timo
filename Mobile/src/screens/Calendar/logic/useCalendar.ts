import { useMemo, useState } from 'react';
import { addMonths, monthGrid } from '../../../shared/domain/dates';
import { occurrencesOn, type Occurrence } from '../../../shared/domain/recurrence';
import { useNow } from '../../../shared/hooks/useNow';
import { useAppSelector, useCommit, useFormCommit, useView } from '../../../shared/store/hooks';
import { taskDeletionOperations, useTaskSelection } from '../../Tasks/logic/useTaskSelection';

export function useCalendar() {
  const view = useView();
  const canSelectTasks = useAppSelector((state) => state.session.user?.role === 'PARENT');
  const commit = useCommit();
  const formCommit = useFormCommit();
  const { today } = useNow();
  const selection = useTaskSelection();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);
  const items = occurrencesOn(view.tasks, selected);
  const visibleTaskIds = [...new Set(items.map((task) => task.id))];
  const allSelected = visibleTaskIds.length > 0 && visibleTaskIds.every((id) => selection.selectedIds.has(id));

  const days = useMemo(
    () =>
      monthGrid(month, view.settings.weekStartsOn).map((date) => ({
        date,
        inMonth: date.startsWith(month),
        count: occurrencesOn(view.tasks, date).length,
      })),
    [month, view.tasks, view.settings.weekStartsOn],
  );

  return {
    today,
    month,
    selected,
    days,
    items,
    canSelectTasks,
    selectedIds: selection.selectedIds,
    allSelected,
    toggleSelection: selection.toggleSelection,
    toggleAll: () => selection.toggleAll(visibleTaskIds),
    clearSelection: selection.clearSelection,
    busy: formCommit.busy,
    failure: formCommit.failure,
    deleteSelected: async () => {
      const ids = [...selection.selectedIds];
      if (!canSelectTasks || !ids.length) return false;
      const removed = await formCommit.submit(taskDeletionOperations(ids));
      if (removed) selection.clearSelection();
      return removed;
    },
    select: (date: string) => {
      selection.clearSelection();
      setSelected(date);
      setMonth(date.slice(0, 7));
    },
    shift: (by: number) => {
      selection.clearSelection();
      const next = addMonths(month, by);
      setMonth(next);
      setSelected(today.startsWith(next) ? today : `${next}-01`);
    },
    toggle: (task: Occurrence) => commit({ type: 'task.complete', id: task.id, date: task.occurrenceDate, completed: !task.completed }),
  };
}
