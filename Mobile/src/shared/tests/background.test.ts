import * as TaskManager from 'expo-task-manager';
import '../notifications/push';
import { applyLocally, runSync } from '../services/sync';
import { restoreStore } from '../store/store';

jest.mock('expo-task-manager', () => ({ defineTask: jest.fn() }));
jest.mock('../services/sync', () => ({ runSync: jest.fn(), applyLocally: jest.fn(), startSyncEffects: jest.fn() }));
jest.mock('../store/store', () => ({ ...jest.requireActual('../store/store'), restoreStore: jest.fn() }));

describe('push received while the app is closed', () => {
  it('pulls the server changes and re-applies alarms and rules', async () => {
    const [, task] = jest.mocked(TaskManager.defineTask).mock.calls.find(([name]) => name === 'timo.push')!;
    await task({ data: {}, error: null, executionInfo: { eventId: '1', taskName: 'timo.push' } });
    expect(restoreStore).toHaveBeenCalled();
    expect(runSync).toHaveBeenCalled();
    expect(applyLocally).toHaveBeenCalled();
  });
});
