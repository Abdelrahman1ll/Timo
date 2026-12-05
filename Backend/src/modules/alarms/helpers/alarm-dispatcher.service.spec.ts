import { build, stub } from '../../../../test/support/mocks';
import { AlarmsService } from '../alarms.service';
import { AlarmDispatcher } from './alarm-dispatcher.service';

describe('AlarmDispatcher', () => {
  it('does not overlap itself and survives a failure', async () => {
    let release!: () => void;
    const alarms = { dispatchDue: jest.fn(() => new Promise<void>((resolve) => (release = resolve))) };
    const { subject } = await build(AlarmDispatcher, [], [stub(AlarmsService, alarms)]);
    const first = subject.tick();
    await subject.tick();
    expect(alarms.dispatchDue).toHaveBeenCalledTimes(1);
    release();
    await first;
    alarms.dispatchDue.mockRejectedValueOnce(new Error('down'));
    await expect(subject.tick()).resolves.toBeUndefined();
  });
});
