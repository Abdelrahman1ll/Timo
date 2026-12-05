import { useMemo, useState } from 'react';
import { addMonths, monthGrid } from '../../../shared/domain/dates';
import { occurrencesOn, type Occurrence } from '../../../shared/domain/recurrence';
import { useNow } from '../../../shared/hooks/useNow';
import { useCommit, useView } from '../../../shared/store/hooks';

export function useCalendar() {
  const view = useView();
  const commit = useCommit();
  const { today } = useNow();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);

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
    items: occurrencesOn(view.tasks, selected),
    select: (date: string) => {
      setSelected(date);
      setMonth(date.slice(0, 7));
    },
    shift: (by: number) => {
      const next = addMonths(month, by);
      setMonth(next);
      setSelected(today.startsWith(next) ? today : `${next}-01`);
    },
    toggle: (task: Occurrence) => commit({ type: 'task.complete', id: task.id, date: task.occurrenceDate, completed: !task.completed }),
  };
}
