import { useState } from 'react';
import type { FormCommitOperation } from '../../../shared/store/hooks';

export function taskDeletionOperations(ids: string[]): FormCommitOperation[] {
  return ids.map((id) => ({
    key: `task-select-delete:${id}`,
    op: { type: 'task.delete' as const, id },
  }));
}

export function useTaskSelection() {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const toggleSelection = (id: string) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };
  const select = (id: string) => setSelectedIds((current) => new Set(current).add(id));
  const toggleAll = (ids: string[]) => {
    setSelectedIds((current) => {
      const next = new Set(current);
      if (ids.length > 0 && ids.every((id) => next.has(id))) {
        ids.forEach((id) => next.delete(id));
      } else {
        ids.forEach((id) => next.add(id));
      }
      return next;
    });
  };
  const clearSelection = () => setSelectedIds(new Set());

  return { selectedIds, toggleSelection, select, toggleAll, clearSelection };
}
