import { build, stub } from '../../../../test/support/mocks';
import { Device } from '../../devices/entities/device.entity';
import { Notification } from '../../notifications/entities/notification.entity';
import { NotificationsService } from '../../notifications/notifications.service';
import { SettingsService } from '../../settings/settings.service';
import { RemindersService } from '../reminders.service';
import { ReminderDispatcher, reminderBody } from './reminder-dispatcher.service';
import type { UpcomingReminder } from './schedule';

const reminder: UpcomingReminder = {
  key: 'task:r1:2026-12-05', type: 'TASK', sourceId: 't1', title: 'Medicine', fireAt: '2026-12-05T07:00:00.000Z',
  isAlarm: true, time: '09:00', offsetMinutes: 0, reminderId: 'r1',
};
const now = new Date('2026-12-05T07:00:30Z');

describe('ReminderDispatcher', () => {
  const notifications = { pushToUser: jest.fn() };
  const reminders = { upcoming: jest.fn(async () => [reminder]) };
  const settings = { timezone: 'Africa/Cairo', language: 'en', soundEnabled: true, vibrationEnabled: false };

  const setup = async () => {
    const built = await build(ReminderDispatcher, [Device, Notification], [
      stub(SettingsService, { get: jest.fn(async () => settings) }),
      stub(RemindersService, reminders),
      stub(NotificationsService, notifications),
    ]);
    built.repo(Device).builder.getRawMany.mockResolvedValue([{ userId: 'u1' }]);
    return built;
  };
  beforeEach(() => jest.clearAllMocks());

  it('pushes a reminder that fell due, on the alarm channel', async () => {
    const { subject } = await setup();
    await expect(subject.dispatch(now)).resolves.toBe(1);
    expect(notifications.pushToUser).toHaveBeenCalledWith(
      'u1',
      expect.objectContaining({ reminder: expect.objectContaining({ tag: 'plan:task:r1:2026-12-05', channelId: 'alarms-s1v0' }) }),
      { notificationId: 'new' },
    );
  });

  it('does not send what another run already claimed', async () => {
    const { subject, repo } = await setup();
    repo(Notification).builder.execute.mockResolvedValue({ affected: 0 });
    await expect(subject.dispatch(now)).resolves.toBe(0);
    expect(notifications.pushToUser).not.toHaveBeenCalled();
  });

  it('leaves reminders that are not due or are too old', async () => {
    const { subject } = await setup();
    await expect(subject.dispatch(new Date('2026-12-05T06:59:00Z'))).resolves.toBe(0);
    await expect(subject.dispatch(new Date('2026-12-05T07:30:00Z'))).resolves.toBe(0);
  });

  it('words the message in the user language', () => {
    expect(reminderBody({ ...reminder, offsetMinutes: 10 }, 'en')).toBe('Starts at 09:00');
    expect(reminderBody(reminder, 'ar')).toBe('حان الوقت');
  });
});
