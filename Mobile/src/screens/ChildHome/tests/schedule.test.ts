import { makeRoutine, makeTask } from '../../../shared/testing/app';
import { emptySnapshot } from '../../../shared/store/data';
import { daySchedule, parentWork } from '../logic/schedule';

const today = '2026-12-05';

describe('a child\u2019s day', () => {
  it('is listed in clock order with untimed tasks last', () => {
    const data = {
      ...emptySnapshot,
      tasks: [makeTask({ id: 'loose', date: today }), makeTask({ id: 'late', date: today, dueTime: '18:00' })],
      routines: [makeRoutine()],
    };
    expect(daySchedule(data, today).map((e) => e.key)).toEqual(['item-1', 'late', 'loose']);
  });

  it('does not place a later due time into the start day timeline', () => {
    const data = {
      ...emptySnapshot,
      tasks: [makeTask({ date: today, dueDate: '2026-12-06', dueTime: '04:00' })],
    };
    expect(daySchedule(data, today)[0]).toMatchObject({ time: null });
    expect(daySchedule(data, '2026-12-06')).toHaveLength(0);
  });

  it('counts only the parent\u2019s tasks and lists those still to come', () => {
    const work = parentWork(
      [
        makeTask({ id: 'own', date: today }),
        makeTask({ id: 'done', date: today, assignedMemberId: 'm', completedAt: `${today}T08:00:00Z` }),
        makeTask({ id: 'open', date: today, assignedMemberId: 'm' }),
        makeTask({ id: 'next', date: '2026-12-08', assignedMemberId: 'm' }),
        makeTask({ id: 'mine-next', date: '2026-12-08' }),
      ],
      today,
    );
    expect(work).toMatchObject({ done: 1, count: 2 });
    expect(work.coming.map((t) => t.id)).toEqual(['next']);
  });
});
