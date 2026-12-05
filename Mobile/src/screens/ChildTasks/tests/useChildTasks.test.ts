import { act } from '@testing-library/react-native';
import { useLocalSearchParams } from 'expo-router';
import { renderLogic } from '../../../shared/testing/app';
import { useChildTasks } from '../logic/useChildTasks';
import en from '../locales/en';

describe('useChildTasks', () => {
  beforeEach(() => jest.mocked(useLocalSearchParams).mockReturnValue({ id: 'c1' }));
  afterEach(() => jest.mocked(useLocalSearchParams).mockReturnValue({}));

  it('refuses a task without a due date before asking the server', async () => {
    const { result } = await renderLogic(useChildTasks);
    await act(async () => result.current.addTask());
    await act(async () => result.current.saveTask({ ...result.current.editing!.task, title: 'x', date: null }));
    expect(result.current.failure).toBe(en.errors.due);
    expect(result.current.editing).not.toBeNull();
  });

  it('keeps an alarm the server never received', async () => {
    const { result } = await renderLogic(useChildTasks);
    await act(async () => result.current.addAlarm({ id: 't', title: 'Homework' }));
    await act(async () => result.current.sendAlarm(result.current.alarm!));
    expect(result.current.failure).toBeTruthy();
    expect(result.current.alarm?.taskId).toBe('t');
  });
});
