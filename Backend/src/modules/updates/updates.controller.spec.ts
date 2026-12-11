import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { AppUpdate } from './entities/app-update.entity';
import { UpdatesController } from './updates.controller';
import { UpdatesService } from './updates.service';

describe('UpdatesController', () => {
  const service = { next: jest.fn(), file: jest.fn(), publish: jest.fn(), list: jest.fn(), remove: jest.fn() };
  let controller: UpdatesController;
  const response = () => {
    const res = { setHeader: jest.fn(), status: jest.fn(), end: jest.fn(), send: jest.fn() };
    res.status.mockReturnValue(res);
    return res;
  };
  const req = { get: () => 'timo.example.com', protocol: 'http' } as never;
  const headers = { 'expo-platform': 'android', 'expo-runtime-version': 'r1', 'eas-client-id': 'phone-1' };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      controllers: [UpdatesController],
      providers: [
        { provide: UpdatesService, useValue: service },
        { provide: ConfigService, useValue: { get: () => 'key' } },
      ],
    }).compile();
    controller = module.get(UpdatesController);
  });

  it('answers 204 when there is nothing to download', async () => {
    service.next.mockResolvedValue(null);
    const res = response();
    await controller.manifest(headers, req, res as never);
    expect(res.status).toHaveBeenCalledWith(204);
    expect(res.setHeader).toHaveBeenCalledWith('expo-protocol-version', '1');
  });

  it('sends the manifest of the update, with HTTPS file addresses', async () => {
    const asset = { hash: 'ab', key: 'bundle', contentType: 'application/javascript', fileExtension: '.bundle' };
    service.next.mockResolvedValue(
      Object.assign(new AppUpdate(), { id: 'u', createdAt: new Date(), runtimeVersion: 'r1', number: 1, launchAsset: asset, assets: [] }),
    );
    const res = response();
    await controller.manifest({ ...headers, 'expo-current-update-id': 'ABC' }, req, res as never);
    expect(service.next).toHaveBeenCalledWith({ platform: 'android', runtimeVersion: 'r1', clientId: 'phone-1', currentUpdateId: 'abc' });
    expect(JSON.parse(res.send.mock.calls[0][0]).launchAsset.url).toBe('https://timo.example.com/api/v1/updates/files/ab');
  });

  it('gives no turn to a caller without a client id', async () => {
    const res = response();
    await controller.manifest({ ...headers, 'eas-client-id': undefined }, req, res as never);
    expect(service.next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(204);
  });

  it('refuses a request that does not say what the phone is', async () => {
    await expect(controller.manifest({}, req, response() as never)).rejects.toThrow(BadRequestException);
  });

  it('serves a file that may be cached for good', async () => {
    service.file.mockResolvedValue({ contentType: 'image/png', data: Buffer.from('x') });
    const res = response();
    await controller.file('ab', res as never);
    expect(res.setHeader).toHaveBeenCalledWith('content-type', 'image/png');
    expect(res.send).toHaveBeenCalledWith(Buffer.from('x'));
  });

  it('hands publishing, listing and removal to the service', async () => {
    const dto = {} as never;
    await controller.publish(dto);
    await controller.list();
    await controller.remove('id');
    expect(service.publish).toHaveBeenCalledWith(dto, []);
    expect(service.list).toHaveBeenCalled();
    expect(service.remove).toHaveBeenCalledWith('id');
  });
});
