import { Test } from '@nestjs/testing';
import { user } from '../../../test/support/mocks';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';
import { AdminKeyGuard } from './helpers/admin-key.guard';
import { TtsService } from './helpers/tts.service';

describe('NotificationsController', () => {
  const service = { announce: jest.fn(async () => 'ok'), list: jest.fn(async () => 'ok'), markAllRead: jest.fn(async () => 'ok'), markRead: jest.fn(async () => 'ok'), remove: jest.fn(async () => 'ok'), reportDeliveries: jest.fn(async () => 'ok') };
  let controller: NotificationsController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const builder = Test.createTestingModule({
      controllers: [NotificationsController],
      providers: [{ provide: NotificationsService, useValue: service }, { provide: TtsService, useValue: {} }],
    });
    builder.overrideGuard(AdminKeyGuard).useValue({ canActivate: () => true });
    controller = (await builder.compile()).get(NotificationsController);
  });

  it('lists notifications', async () => {
    await controller.list(user, {});
    expect(service.list).toHaveBeenCalledWith('u1', {});
  });

  it('marks all read', async () => {
    await controller.readAll(user);
    expect(service.markAllRead).toHaveBeenCalledWith('u1');
  });

  it('records deliveries', async () => {
    await controller.deliveries(user, {} as never);
    expect(service.reportDeliveries).toHaveBeenCalledWith('u1', {});
  });

  it('publishes an announcement', async () => {
    await controller.announce({} as never);
    expect(service.announce).toHaveBeenCalledWith({});
  });

  it('marks one read', async () => {
    await controller.read(user, 'n1');
    expect(service.markRead).toHaveBeenCalledWith('u1', 'n1');
  });

  it('removes one', async () => {
    await controller.remove(user, 'n1');
    expect(service.remove).toHaveBeenCalledWith('u1', 'n1');
  });
});
