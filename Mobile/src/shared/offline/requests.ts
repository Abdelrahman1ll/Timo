import type { Op, TaskInput } from './ops';

export interface ApiRequest {
  url: string;
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: object;
}

function taskBody(task: TaskInput) {
  const {
    title,
    description,
    notes,
    date,
    dueDate,
    startTime,
    dueTime,
    priority,
    categoryId,
    afterTaskId,
    recurrence,
    recurrenceDays,
    recurrenceEnd,
    reminders,
  } = task;
  return {
    title,
    description,
    notes,
    date,
    dueDate,
    startTime,
    dueTime,
    priority,
    categoryId,
    afterTaskId: afterTaskId ?? null,
    recurrence,
    recurrenceDays,
    recurrenceEnd,
    reminders: reminders.map(({ offsetMinutes, isAlarm }) => ({ offsetMinutes, isAlarm })),
  };
}

export function toRequest(op: Op): ApiRequest {
  switch (op.type) {
    case 'task.save':
      return op.isNew
        ? { method: 'POST', url: '/tasks', body: { id: op.task.id, ...taskBody(op.task) } }
        : { method: 'PATCH', url: `/tasks/${op.task.id}`, body: taskBody(op.task) };
    case 'task.delete':
      return { method: 'DELETE', url: `/tasks/${op.id}` };
    case 'task.complete':
      return { method: 'POST', url: `/tasks/${op.id}/${op.completed ? 'complete' : 'reopen'}`, body: { date: op.date } };
    case 'task.postpone':
      return { method: 'POST', url: `/tasks/${op.id}/postpone`, body: { id: op.copyId, date: op.date, occurrenceDate: op.occurrenceDate } };
    case 'reminder.snooze':
      return { method: 'POST', url: `/reminders/${op.reminderId}/snooze`, body: { minutes: op.minutes } };
    case 'category.create':
      return { method: 'POST', url: '/task-categories', body: op.category };
    case 'routine.create':
      return { method: 'POST', url: '/routines', body: op.routine };
    case 'routine.update':
      return { method: 'PATCH', url: `/routines/${op.id}`, body: op.patch };
    case 'routine.delete':
      return { method: 'DELETE', url: `/routines/${op.id}` };
    case 'item.save': {
      const { id, routineId, ...body } = op.item;
      return op.isNew
        ? { method: 'POST', url: `/routines/${routineId}/items`, body: { id, ...body } }
        : { method: 'PATCH', url: `/routines/items/${id}`, body };
    }
    case 'item.delete':
      return { method: 'DELETE', url: `/routines/items/${op.id}` };
    case 'item.complete':
      return { method: op.completed ? 'PUT' : 'DELETE', url: `/routines/items/${op.id}/completions/${op.date}` };
    case 'habit.save': {
      const { id, startDate, ...body } = op.habit;
      return op.isNew
        ? { method: 'POST', url: '/habits', body: { id, startDate, ...body } }
        : { method: 'PATCH', url: `/habits/${id}`, body };
    }
    case 'habit.delete':
      return { method: 'DELETE', url: `/habits/${op.id}` };
    case 'habit.record':
      return { method: 'PUT', url: `/habits/${op.id}/records/${op.date}`, body: { count: op.count } };
    case 'app.save': {
      const { id, platform, appIdentifier, displayName, category, isControlled, blockInFocus, groupId, deviceId } = op.app;
      return {
        method: 'PUT',
        url: '/applications',
        body: {
          id,
          platform,
          appIdentifier,
          displayName,
          ...(category ? { category } : {}),
          isControlled,
          blockInFocus,
          groupId,
          deviceId,
        },
      };
    }
    case 'app.delete':
      return { method: 'DELETE', url: `/applications/${op.id}` };
    case 'group.save': {
      const { id, name, color } = op.group;
      const body = { name, color, applicationIds: op.applicationIds };
      return op.isNew
        ? { method: 'POST', url: '/app-groups', body: { id, ...body } }
        : { method: 'PATCH', url: `/app-groups/${id}`, body };
    }
    case 'group.delete':
      return { method: 'DELETE', url: `/app-groups/${op.id}` };
    case 'limit.save': {
      const { id, scope, applicationId, groupId, ...rules } = op.limit;
      return op.isNew
        ? {
            method: 'POST',
            url: '/limits',
            body: { id, scope, ...(scope === 'APP' ? { applicationId } : { groupId }), ...rules },
          }
        : { method: 'PATCH', url: `/limits/${id}`, body: rules };
    }
    case 'limit.delete':
      return { method: 'DELETE', url: `/limits/${op.id}` };
    case 'limit.exception': {
      const { clientId, grantedAt, localDate } = op.exception;
      return { method: 'POST', url: `/limits/${op.limitId}/exceptions`, body: { clientId, grantedAt, localDate } };
    }
    case 'focus.save':
      return { method: 'PUT', url: `/focus/sessions/${op.clientId}`, body: op.session };
    case 'usage.upload':
      return { method: 'POST', url: '/usage/batch', body: { deviceId: op.deviceId, records: op.records } };
    case 'settings.update':
      return { method: 'PATCH', url: '/settings', body: op.patch };
  }
}
