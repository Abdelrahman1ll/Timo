import { act } from '@testing-library/react-native';
import { toLocalDate } from '../../../shared/domain/dates';
import { makeTask, queued, renderLogic, signedInStore } from '../../../shared/testing/app';
import { useChildHome } from '../logic/useChildHome';

const today = toLocalDate(new Date());
const alarm = {
  id: 'a1', taskId: null, title: 'Dinner', body: 'Come', nextAt: new Date(Date.now() + 3_600_000).toISOString(),
  repeatMinutes: 10, maxSends: 3, sendCount: 0, receivedSends: 0,
};

describe('useChildHome', () => {
  it('lists a repeating alarm once and completes a task', async () => {
    const store = signedInStore({ tasks: [makeTask({ date: today, assignedMemberId: 'm' })], alarms: [alarm] });
    const { result } = await renderLogic(useChildHome, store);
    expect(result.current.alarms.map((a) => a.key)).toEqual(['alarm:a1:0']);
    expect(result.current.phoneTime).toBeNull();
    expect(result.current.enforcement).toBe('ok');
    const [entry] = result.current.schedule;
    await act(() => (entry.kind === 'task' ? result.current.toggle(entry.task) : undefined));
    expect(queued(store)).toEqual([{ type: 'task.complete', id: 'task-1', date: today, completed: true }]);
  });

  it('notices a paused phone', async () => {
    const rule = { id: 'r', appIdentifier: '*', appName: '', blocked: true, dailyMinutes: null, dayOverrides: null, blockWindows: null };
    const { result } = await renderLogic(useChildHome, signedInStore({ restrictions: [rule] }));
    expect(result.current.phoneBlocked).toBe(true);
    expect(result.current.enforcement).not.toBe('ok');
  });
});
