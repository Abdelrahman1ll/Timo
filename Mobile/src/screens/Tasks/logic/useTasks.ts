import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import type { Priority } from '../../../shared/api/types';
import { addDays } from '../../../shared/domain/dates';
import { occurrencesOn, overdueTasks, type Occurrence } from '../../../shared/domain/recurrence';
import { useNow } from '../../../shared/hooks/useNow';
import type { TaskInput } from '../../../shared/offline/ops';
import { newId } from '../../../shared/services/device';
import { useCommit, useView } from '../../../shared/store/hooks';
import { emptyTask, toInput } from './taskForm';

export type Mode = 'list' | 'agenda';
export type Status = 'open' | 'completed';
export interface Editing {
  task: TaskInput;
  isNew: boolean;
}

export function useTasks() {
  const view = useView();
  const commit = useCommit();
  const { today, now } = useNow();
  const params = useLocalSearchParams<{ edit?: string; create?: string; date?: string }>();
  const [mode, setMode] = useState<Mode>('list');
  const [status, setStatus] = useState<Status>('open');
  const [priority, setPriority] = useState<Priority | null>(null);
  const [day, setDay] = useState(today);
  const [editing, setEditing] = useState<Editing | null>(null);

  // Other screens open the editor by navigating here with a parameter.
  const request = params.create ? `create:${params.date ?? ''}` : params.edit ? `edit:${params.edit}` : null;
  const [handled, setHandled] = useState<string | null>(null);
  if (request !== handled) {
    const task = params.edit ? view.tasks.find((t) => t.id === params.edit) : undefined;
    // A task still on its way from the server is picked up on a later render.
    if (!params.edit || task) {
      setHandled(request);
      if (params.create) setEditing({ task: emptyTask(newId(), params.date ?? today), isNew: true });
      else if (task) setEditing({ task: toInput(task), isNew: false });
    }
  }
  useEffect(() => {
    if (request && request === handled) router.setParams({ create: undefined, edit: undefined, date: undefined });
  }, [request, handled]);

  const matches = (t: { priority: Priority }) => !priority || t.priority === priority;

  // A parent's task opens to read and complete, as the occurrence in front of the child.
  const source = editing && !editing.isNew ? view.tasks.find((t) => t.id === editing.task.id) : undefined;
  let assigned: Occurrence | null = null;
  if (source?.assignedMemberId) {
    const occurrenceDate = source.recurrence === 'NONE' ? (source.date ?? source.dueDate ?? today) : mode === 'agenda' ? day : today;
    const completed = source.recurrence === 'NONE' ? !!source.completedAt : source.completions.some((c) => c.localDate === occurrenceDate && !c.skipped);
    assigned = { ...source, occurrenceDate, completed };
  }

  const list = view.tasks
    .filter(matches)
    .filter((t) => {
      const done = t.recurrence === 'NONE' ? !!t.completedAt : t.completions.some((c) => c.localDate === today && !c.skipped);
      return done === (status === 'completed');
    })
    .sort((a, b) => `${a.date ?? a.dueDate ?? '9'}${a.startTime ?? a.dueTime ?? ''}`.localeCompare(`${b.date ?? b.dueDate ?? '9'}${b.startTime ?? b.dueTime ?? ''}`))
    .map((t): Occurrence => {
      // A repeating task is listed once, acting on today's occurrence.
      const occurrenceDate = t.recurrence === 'NONE' ? (t.date ?? t.dueDate ?? today) : today;
      return { ...t, occurrenceDate, completed: status === 'completed' };
    });

  return {
    mode,
    setMode,
    status,
    setStatus,
    priority,
    setPriority,
    day,
    isToday: day === today,
    shiftDay: (by: number) => setDay((d) => addDays(d, by)),
    list,
    agenda: occurrencesOn(view.tasks, day).filter(matches),
    overdue: day === today ? overdueTasks(view.tasks, today, now).filter(matches) : [],
    unscheduled: view.tasks.filter((t) => !t.date && !t.dueDate && !t.completedAt && matches(t)).map((t): Occurrence => ({ ...t, occurrenceDate: today, completed: false })),
    categories: view.categories,
    editing,
    assigned,
    create: () => setEditing({ task: emptyTask(newId(), mode === 'agenda' ? day : today), isNew: true }),
    edit: (id: string) => {
      const task = view.tasks.find((t) => t.id === id);
      if (task) setEditing({ task: toInput(task), isNew: false });
    },
    close: () => setEditing(null),
    save: (task: TaskInput) => {
      commit({ type: 'task.save', task: { ...task, title: task.title.trim() }, isNew: editing?.isNew ?? true });
      setEditing(null);
    },
    remove: (id: string) => {
      commit({ type: 'task.delete', id });
      setEditing(null);
    },
    postpone: (id: string) => {
      const task = view.tasks.find((t) => t.id === id);
      if (!task) return;
      const occurrenceDate = task.recurrence === 'NONE' ? (task.date ?? task.dueDate ?? today) : mode === 'agenda' ? day : today;
      commit({ type: 'task.postpone', id, occurrenceDate, date: addDays(occurrenceDate > today ? occurrenceDate : today, 1), copyId: newId() });
      setEditing(null);
    },
    toggle: (task: Occurrence) => {
      // Repeating tasks can only be completed on a day they occur.
      if (task.recurrence !== 'NONE' && !occurrencesOn(view.tasks, task.occurrenceDate).some((t) => t.id === task.id)) return;
      commit({ type: 'task.complete', id: task.id, date: task.occurrenceDate, completed: !task.completed });
    },
    createCategory: (name: string, color: string) => {
      const category = { id: newId(), name, color };
      commit({ type: 'category.create', category });
      return category.id;
    },
  };
}
