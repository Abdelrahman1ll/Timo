import { emptyAlarm, fromAssigned, toAlarm, toAssigned } from '../logic/draft';

const now = new Date(2026, 11, 5, 12, 0);

describe('child task drafts', () => {
  it('sends only what a parent may set', () => {
    const task = fromAssigned({
      id: 't', title: ' Homework ', description: null, date: '2026-12-05', dueDate: '2026-12-06', startTime: null, dueTime: '18:00', priority: 'HIGH', recurrence: 'NONE',
      recurrenceDays: [], recurrenceEnd: null, completedAt: null, reminders: [{ id: 'r', offsetMinutes: 5, isAlarm: true }], status: 'pending',
    });
    const body = toAssigned({ ...task, date: '2026-12-05' });
    expect(body).toMatchObject({ title: 'Homework', dueDate: '2026-12-06', reminders: [{ offsetMinutes: 5, isAlarm: true }] });
    for (const key of ['id', 'categoryId', 'notes']) expect(body).not.toHaveProperty(key);
  });

  it('rings now without a time', () => {
    expect(toAlarm({ ...emptyAlarm('2026-12-05'), title: 'Dinner', repeatMinutes: 10 }, now)).toEqual({
      alarm: { title: 'Dinner', message: null, taskId: null, repeatMinutes: null },
    });
  });

  it('needs a title and a time still ahead', () => {
    const later = { ...emptyAlarm('2026-12-05', { id: 't', title: 'Homework' }), later: true, repeatMinutes: 30 };
    expect(toAlarm(emptyAlarm('2026-12-05'), now)).toEqual({ error: 'title' });
    expect(toAlarm(later, now)).toEqual({ error: 'time' });
    expect(toAlarm({ ...later, time: '08:00' }, now)).toEqual({ error: 'past' });
    expect(toAlarm({ ...later, time: '20:00' }, now)).toMatchObject({ alarm: { taskId: 't', repeatMinutes: 30, fireAt: expect.any(String) } });
  });
});
