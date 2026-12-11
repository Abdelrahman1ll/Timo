import { buildRules, type NativeStrings } from '../../../modules/timo-wellbeing';
import { addDays, diffDays, localInstant, toLocalDate } from '../domain/dates';
import { allowanceFor, limitStatuses } from '../domain/limits';
import { isWaiting, occursOn, overdueTasks } from '../domain/recurrence';
import { MAX_PENDING, planNotifications } from '../notifications/planner';
import { emptySnapshot } from '../store/data';
import { makeApp, makeHabit, makeLimit, makeTask } from '../testing/app';

const data = { ...emptySnapshot, applications: [makeApp()], limits: [makeLimit()] };
const strings = {} as NativeStrings;
const texts = { task: 'at {time}', taskNow: 'now', routine: '{time}', habit: 'habit' };

describe('recurrence', () => {
  const monthly = makeTask({ date: '2026-01-31', recurrence: 'MONTHLY' });

  it('clamps a monthly task to short months', () => {
    expect(occursOn(monthly, '2026-02-28')).toBe(true);
    expect(occursOn(monthly, '2026-02-27')).toBe(false);
  });

  it('lists unfinished one-off tasks as overdue', () => {
    expect(overdueTasks([makeTask({ date: '2026-01-01' }), monthly], '2026-02-01')).toHaveLength(1);
  });

  it('uses the due date and time to detect overdue tasks', () => {
    const task = makeTask({ date: '2026-12-08', dueDate: '2026-12-09', startTime: '22:00', dueTime: '04:00' });
    expect(overdueTasks([task], '2026-12-09', localInstant('2026-12-09', '03:59'))).toHaveLength(0);
    expect(overdueTasks([task], '2026-12-09', localInstant('2026-12-09', '04:01'))).toHaveLength(1);
    expect(diffDays('2026-12-08', '2026-12-09')).toBe(1);
  });
});

describe('waiting tasks', () => {
  const parent = makeTask({ id: 'p', date: '2026-12-09' });
  const child = makeTask({ id: 'c', afterTaskId: 'p' });

  it('waits until the task it follows is done', () => {
    expect(isWaiting(child, [parent, child])).toBe(true);
    expect(isWaiting(child, [{ ...parent, completedAt: '2026-12-09T12:00:00Z' }, child])).toBe(false);
  });

  it('does not wait for a task that no longer exists or once it is done itself', () => {
    expect(isWaiting(child, [child])).toBe(false);
    expect(isWaiting({ ...child, completedAt: '2026-12-09T12:00:00Z' }, [parent, child])).toBe(false);
    expect(isWaiting(parent, [parent, child])).toBe(false);
  });
});

describe('limits', () => {
  it('prefers the weekday override', () => {
    // 2026-12-05 is a Saturday.
    expect(allowanceFor(makeLimit({ dayOverrides: { '6': 120 } }), '2026-12-05')).toBe(120);
    expect(allowanceFor(makeLimit(), '2026-12-05')).toBe(60);
  });

  it('subtracts measured usage', () => {
    expect(limitStatuses(data, { 'ios:selection:a': 45 * 60_000 }, '2026-12-05')[0]).toMatchObject({ used: 45, remaining: 15 });
  });
});

describe('native rules', () => {
  it('expands a budget to every weekday', () => {
    const [rule] = buildRules(data, null, strings).rules;
    expect(rule.packages).toEqual(['ios:selection:a']);
    expect(Object.values(rule.minutes)).toEqual(Array(7).fill(60));
  });

  it('turns a parent block into a window that never closes, with no temporary access', () => {
    const base = { appName: 'Game', dailyMinutes: 30, dayOverrides: null, blockWindows: null };
    const restrictions = [
      { ...base, id: 'a', appIdentifier: 'com.game', blocked: true },
      { ...base, id: 'b', appIdentifier: '*', blocked: false },
    ];
    const [game, phone] = buildRules({ ...data, restrictions }, null, { wholePhone: 'Phone' } as NativeStrings).rules;
    expect(game).toMatchObject({ limitId: 'parent:a', minutes: {}, windows: [{ start: 0, end: 1440 }], allowExceptions: false });
    expect(phone).toMatchObject({ name: 'Phone', packages: ['*'] });
    expect(phone.minutes['3']).toBe(30);
  });

  it('never blocks an allowed app or during a break', () => {
    const focus = { phase: 'focus' as const, endsAt: Date.now() + 60_000, blockedApps: ['a', 'b'] };
    const allowed = { ...data, settings: { ...data.settings, focusAllowedApps: ['b'] } };
    expect(buildRules(allowed, focus, strings).focus?.packages).toEqual(['a']);
    expect(buildRules(allowed, { ...focus, phase: 'break' }, strings).focus).toBeNull();
  });
});

describe('notification planner', () => {
  const now = new Date();
  const task = makeTask({
    date: toLocalDate(now),
    startTime: '23:59',
    recurrence: 'DAILY',
    reminders: [{ id: 'r', offsetMinutes: 0, isAlarm: true, snoozedUntil: null }],
  });

  it('plans alarms ahead and skips completed days', () => {
    const tomorrow = addDays(toLocalDate(now), 1);
    const done = { ...task, completions: [{ localDate: tomorrow, skipped: false }] };
    const keys = planNotifications({ ...emptySnapshot, tasks: [done] }, {}, texts, now).map((n) => n.key);
    expect(keys).toContain(`task:r:${addDays(tomorrow, 1)}`);
    expect(keys).not.toContain(`task:r:${tomorrow}`);
  });

  it('plans a due-time reminder on the later due date', () => {
    const start = toLocalDate(now);
    const due = addDays(start, 1);
    const overnight = makeTask({
      date: start,
      dueDate: due,
      startTime: null,
      dueTime: '23:59',
      reminders: [{ id: 'due', offsetMinutes: 0, isAlarm: false, snoozedUntil: null }],
    });
    expect(planNotifications({ ...emptySnapshot, tasks: [overnight] }, {}, texts, now).map((n) => n.key)).toContain(`task:due:${start}`);
  });

  it('stays under the pending limit of iOS', () => {
    const habits = Array.from({ length: 10 }, (_, i) => makeHabit({ id: `h${i}`, reminderTime: '23:59' }));
    expect(planNotifications({ ...emptySnapshot, habits }, {}, texts, now)).toHaveLength(MAX_PENDING);
  });

  const alarm = { id: 'a1', taskId: null, title: 'Dinner', body: 'Come', nextAt: new Date(now.getTime() + 60_000).toISOString(), repeatMinutes: 10, maxSends: 3, sendCount: 1, receivedSends: 1 };

  it('plans every ring left of a parent\u2019s alarm, even with notifications off', () => {
    const off = { ...emptySnapshot, alarms: [alarm], settings: { ...emptySnapshot.settings, notificationsEnabled: false } };
    const plan = planNotifications(off, {}, texts, now);
    expect(plan.map((n) => n.key)).toEqual(['alarm:a1:1', 'alarm:a1:2']);
    expect(plan[1].fireAt - plan[0].fireAt).toBe(600_000);
    expect(plan[0]).toMatchObject({ urgent: true, channel: 'alarms' });
  });

  it('stops ringing once the task is done', () => {
    const done = makeTask({ completedAt: now.toISOString() });
    const data = { ...emptySnapshot, tasks: [done], alarms: [{ ...alarm, taskId: done.id }] };
    expect(planNotifications(data, {}, texts, now)).toEqual([]);
  });

  it('plans nothing when notifications are off', () => {
    const off = { ...emptySnapshot, tasks: [task], settings: { ...emptySnapshot.settings, notificationsEnabled: false } };
    expect(planNotifications(off, {}, texts, now)).toEqual([]);
  });
});

describe('spoken reminders', () => {
  it('reads the title at the time, and says how soon beforehand', () => {
    const task = makeTask({
      title: 'درس عربي',
      date: '2026-12-20',
      startTime: '15:00',
      reminders: [
        { id: 'at', offsetMinutes: 0, isAlarm: false, snoozedUntil: null },
        { id: 'before', offsetMinutes: 5, isAlarm: false, snoozedUntil: null },
      ],
    });
    const texts = { task: '{time}', taskNow: '', routine: '', habit: '', speakNow: 'عندك {title}', speakSoon: 'بعد {minutes} دقيقة عندك {title}' };
    const plan = planNotifications({ ...emptySnapshot, tasks: [task] }, {}, texts, new Date('2026-12-19T00:00:00'));
    expect(plan.map((n) => n.speech)).toEqual(['بعد 5 دقيقة عندك درس عربي', 'عندك درس عربي']);
    expect(plan[1].fireAt - plan[0].fireAt).toBe(5 * 60_000);
  });
});
