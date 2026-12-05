import { build, stub } from '../../../test/support/mocks';
import { Device } from '../devices/entities/device.entity';
import { User } from '../users/entities/user.entity';
import { NotificationDelivery } from './entities/notification-delivery.entity';
import { Notification } from './entities/notification.entity';
import { PushService } from './helpers/push.service';
import { NotificationsService } from './notifications.service';

describe('NotificationsService', () => {
  const push = { send: jest.fn() };
  const setup = () =>
    build(NotificationsService, [Notification, NotificationDelivery, Device, User], [stub(PushService, push)]);

  it('records each attempt and forgets a token that can never work', async () => {
    push.send.mockResolvedValue({ ok: false, error: 'gone', invalidToken: true });
    const { subject, repo } = await setup();
    repo(Device).find.mockResolvedValue([{ id: 'd1', platform: 'ANDROID', pushToken: 'x' }]);
    await expect(subject.pushToUser('u1', { data: {} }, { notificationId: 'n1' })).resolves.toBe(0);
    expect(repo(Device).update).toHaveBeenCalledWith({ id: 'd1' }, { pushToken: null });
    expect(repo(NotificationDelivery).insert).toHaveBeenCalledWith(expect.objectContaining({ status: 'FAILED', channel: 'PUSH' }));
  });

  it('returns a cursor only when there are more', async () => {
    const { subject, repo } = await setup();
    repo(Notification).find.mockResolvedValue([{ id: 'a' }, { id: 'b' }]);
    await expect(subject.list('u1', { limit: 1 })).resolves.toMatchObject({ items: [{ id: 'a' }], nextCursor: 'a' });
    await expect(subject.list('u1', { limit: 2 })).resolves.toMatchObject({ nextCursor: null });
  });
});
