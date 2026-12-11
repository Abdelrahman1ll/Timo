import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { build } from '../../../test/support/mocks';
import { ApkReleasesService } from './apk-releases.service';
import { ApkChunk } from './entities/apk-chunk.entity';
import { ApkDevice } from './entities/apk-device.entity';
import { ApkRelease } from './entities/apk-release.entity';

describe('ApkReleasesService', () => {
  const setup = async () => {
    const built = await build(ApkReleasesService, [ApkRelease, ApkChunk, ApkDevice]);
    const chunks = Object.assign(built.repo(ApkChunk), { upsert: jest.fn() });
    const devices = Object.assign(built.repo(ApkDevice), { upsert: jest.fn() });
    return { ...built, chunks, devices, releases: built.repo(ApkRelease) };
  };
  const file = Buffer.from('an apk');
  const sha256 = createHash('sha256').update(file).digest('hex');
  const dto = { versionCode: 3, versionName: '1.1.0', size: file.length, sha256, chunks: 1 };
  const latest = { versionCode: 3, publishedAt: new Date(), intervalSeconds: null };
  const phone = { clientId: 'phone-123', versionCode: 2 };

  it('starts an upload', async () => {
    const { subject, releases } = await setup();
    await subject.create(dto);
    expect(releases.insert).toHaveBeenCalledWith(expect.objectContaining({ versionCode: 3, intervalSeconds: null }));
  });

  it('refuses a version that is not higher than the published one', async () => {
    const { subject, releases } = await setup();
    releases.findOne.mockResolvedValue(latest);
    await expect(subject.create(dto)).rejects.toThrow(ConflictException);
    expect(releases.insert).not.toHaveBeenCalled();
  });

  it('takes the pieces of an unpublished release only', async () => {
    const { subject, releases, chunks } = await setup();
    await expect(subject.addChunk(3, 0, file)).rejects.toThrow(NotFoundException);
    releases.findOneBy.mockResolvedValue({ chunks: 1, publishedAt: null });
    await expect(subject.addChunk(3, 1, file)).rejects.toThrow(BadRequestException);
    await subject.addChunk(3, 0, file);
    expect(chunks.upsert).toHaveBeenCalledWith({ versionCode: 3, position: 0, data: file }, ['versionCode', 'position']);
    releases.findOneBy.mockResolvedValue({ chunks: 1, publishedAt: new Date() });
    await expect(subject.addChunk(3, 0, file)).rejects.toThrow(ConflictException);
  });

  it('publishes a file that arrived whole and drops the oldest ones', async () => {
    const { subject, releases, chunks } = await setup();
    releases.findOneBy.mockResolvedValue({ ...dto, intervalSeconds: null });
    chunks.findOneBy.mockResolvedValue({ data: file });
    releases.find.mockResolvedValue([{ versionCode: 2 }, { versionCode: 1 }]);
    await expect(subject.publish(3)).resolves.toMatchObject({ versionCode: 3, intervalSeconds: 300 });
    expect(releases.update).toHaveBeenCalledWith({ versionCode: 3 }, { publishedAt: expect.any(Date) });
    expect(releases.delete).toHaveBeenCalledTimes(1);
    expect(releases.delete).toHaveBeenCalledWith({ versionCode: 1 });
  });

  it('does not publish a damaged or incomplete file', async () => {
    const { subject, releases, chunks } = await setup();
    releases.findOneBy.mockResolvedValue(dto);
    await expect(subject.publish(3)).rejects.toThrow('Piece 0 is missing');
    chunks.findOneBy.mockResolvedValue({ data: Buffer.from('an apK') });
    await expect(subject.publish(3)).rejects.toThrow('does not match');
    expect(releases.update).not.toHaveBeenCalled();
  });

  it('gives nothing to a phone that is up to date', async () => {
    const { subject, releases } = await setup();
    releases.findOne.mockResolvedValue(latest);
    await expect(subject.next({ ...phone, versionCode: 3 })).resolves.toBeNull();
    expect(releases.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('gives an older phone the newest when a turn is free, otherwise makes it wait', async () => {
    const { subject, releases, devices } = await setup();
    releases.findOne.mockResolvedValue(latest);
    await expect(subject.next(phone)).resolves.toBe(latest);
    expect(devices.update).toHaveBeenCalledWith({ clientId: 'phone-123' }, { grantedVersionCode: 3 });
    releases.builder.execute.mockResolvedValue({ affected: 0 });
    await expect(subject.next(phone)).resolves.toBeNull();
  });

  it('keeps offering it to a phone that had its turn', async () => {
    const { subject, releases, devices } = await setup();
    releases.findOne.mockResolvedValue(latest);
    devices.findOneBy.mockResolvedValue({ grantedVersionCode: 3 });
    await expect(subject.next(phone)).resolves.toBe(latest);
    expect(releases.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('reads the file piece by piece', async () => {
    const { subject, chunks } = await setup();
    chunks.findOneBy.mockResolvedValueOnce({ data: Buffer.from('a') }).mockResolvedValueOnce({ data: Buffer.from('b') });
    const parts: Buffer[] = [];
    for await (const part of subject.read({ versionCode: 3, chunks: 2 })) parts.push(part);
    expect(Buffer.concat(parts).toString()).toBe('ab');
  });

  it('answers 404 for a release that is not there', async () => {
    const { subject, releases } = await setup();
    releases.delete.mockResolvedValue({ affected: 0 });
    await expect(subject.published(9)).rejects.toThrow(NotFoundException);
    await expect(subject.remove(9)).rejects.toThrow(NotFoundException);
  });

  it('lists how far each release has reached', async () => {
    const { subject, releases, devices } = await setup();
    releases.find.mockResolvedValue([{ versionCode: 3, granted: 4 }]);
    devices.countBy.mockResolvedValueOnce(2).mockResolvedValueOnce(9);
    await expect(subject.list()).resolves.toMatchObject([{ versionCode: 3, sentTo: 4, installedOn: 2, phones: 9 }]);
  });
});
