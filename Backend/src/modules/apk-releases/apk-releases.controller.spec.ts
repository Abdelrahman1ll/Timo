import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { PassThrough } from 'node:stream';
import { ApkReleasesController } from './apk-releases.controller';
import { ApkReleasesService } from './apk-releases.service';

describe('ApkReleasesController', () => {
  const service = {
    next: jest.fn(), published: jest.fn(), read: jest.fn(), create: jest.fn(),
    addChunk: jest.fn(), publish: jest.fn(), list: jest.fn(), remove: jest.fn(),
  };
  let controller: ApkReleasesController;
  const req = { get: () => 'timo.example.com', protocol: 'http' } as never;
  const response = () => {
    const res = { setHeader: jest.fn(), status: jest.fn(), end: jest.fn(), json: jest.fn() };
    res.status.mockReturnValue(res);
    return res;
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      controllers: [ApkReleasesController],
      providers: [
        { provide: ApkReleasesService, useValue: service },
        { provide: ConfigService, useValue: { get: () => 'key' } },
      ],
    }).compile();
    controller = module.get(ApkReleasesController);
  });

  it('answers 204 when there is no newer app for this phone', async () => {
    service.next.mockResolvedValue(null);
    const res = response();
    await controller.latest({ versionCode: 2, clientId: 'phone-123' }, req, res as never);
    expect(res.status).toHaveBeenCalledWith(204);
  });

  it('says where to download the newer app', async () => {
    service.next.mockResolvedValue({ versionCode: 3, versionName: '1.1.0', size: 5, sha256: 'ab', message: null });
    const res = response();
    await controller.latest({ versionCode: 2, clientId: 'phone-123' }, req, res as never);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ versionCode: 3, url: 'https://timo.example.com/api/v1/apk-releases/3/file' }),
    );
  });

  it('streams the file with its size', async () => {
    service.published.mockResolvedValue({ versionCode: 3, chunks: 2, size: 2 });
    service.read.mockReturnValue([Buffer.from('a'), Buffer.from('b')]);
    const res = Object.assign(new PassThrough(), { setHeader: jest.fn() });
    const received: Buffer[] = [];
    res.on('data', (part: Buffer) => received.push(part));
    await controller.file(3, res as never);
    expect(res.setHeader).toHaveBeenCalledWith('content-length', '2');
    expect(Buffer.concat(received).toString()).toBe('ab');
  });

  it('refuses an upload without its piece', () => {
    expect(() => controller.chunk(3, 0)).toThrow(BadRequestException);
  });

  it('hands uploading, publishing, listing and removal to the service', async () => {
    const dto = {} as never;
    const data = Buffer.from('x');
    await controller.create(dto);
    await controller.chunk(3, 0, { buffer: data });
    await controller.publish(3);
    await controller.list();
    await controller.remove(3);
    expect(service.create).toHaveBeenCalledWith(dto);
    expect(service.addChunk).toHaveBeenCalledWith(3, 0, data);
    expect(service.publish).toHaveBeenCalledWith(3);
    expect(service.list).toHaveBeenCalled();
    expect(service.remove).toHaveBeenCalledWith(3);
  });
});
