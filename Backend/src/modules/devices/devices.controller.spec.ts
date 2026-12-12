import { Test } from '@nestjs/testing';
import { user } from '../../../test/support/mocks';
import { DevicesController } from './devices.controller';
import { DevicesService } from './devices.service';

describe('DevicesController', () => {
  const service = { list: jest.fn(async () => 'ok'), register: jest.fn(async () => 'ok'), remove: jest.fn(async () => 'ok'), update: jest.fn(async () => 'ok') };
  let controller: DevicesController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const builder = Test.createTestingModule({
      controllers: [DevicesController],
      providers: [{ provide: DevicesService, useValue: service }],
    });
    controller = (await builder.compile()).get(DevicesController);
  });

  it('lists the caller devices', async () => {
    await controller.list(user);
    expect(service.list).toHaveBeenCalledWith('u1');
  });

  it('registers a device for the caller', async () => {
    await controller.register(user, {} as never);
    expect(service.register).toHaveBeenCalledWith('u1', {});
  });

  it('updates a device', async () => {
    await controller.update(user, 'd9', {});
    expect(service.update).toHaveBeenCalledWith('u1', 'd9', {});
  });

  it('passes a heartbeat and its token on', async () => {
    Object.assign(service, { heartbeat: jest.fn(), heartbeatToken: jest.fn() });
    const calls = service as unknown as { heartbeat: jest.Mock; heartbeatToken: jest.Mock };
    await controller.heartbeat({ deviceId: 'd9', token: 't' });
    await controller.heartbeatToken(user, 'd9');
    expect(calls.heartbeat).toHaveBeenCalledWith('d9', 't', undefined);
    await controller.heartbeat({ deviceId: 'd9', token: 't', attempt: 'UNINSTALL' });
    expect(calls.heartbeat).toHaveBeenLastCalledWith('d9', 't', 'UNINSTALL');
    expect(calls.heartbeatToken).toHaveBeenCalledWith('u1', 'd9');
  });

  it('removes a device', async () => {
    await controller.remove(user, 'd9', {});
    expect(service.remove).toHaveBeenCalledWith('u1', 'd9', undefined);
    await controller.remove(user, 'd9', { parentPassword: 'parent-pass' });
    expect(service.remove).toHaveBeenLastCalledWith('u1', 'd9', 'parent-pass');
  });
});
