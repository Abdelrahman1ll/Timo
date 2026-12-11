import { BadRequestException, NotFoundException } from '@nestjs/common';
import { build } from '../../../test/support/mocks';
import { AppUpdate } from './entities/app-update.entity';
import { UpdateDevice } from './entities/update-device.entity';
import { UpdateFile } from './entities/update-file.entity';
import { UpdatesService } from './updates.service';

describe('UpdatesService', () => {
  const setup = async () => {
    const built = await build(UpdatesService, [AppUpdate, UpdateFile, UpdateDevice]);
    const upsert = jest.fn();
    const devices = Object.assign(built.repo(UpdateDevice), { upsert });
    return { ...built, devices, updates: built.repo(AppUpdate), files: built.repo(UpdateFile) };
  };
  const request = { platform: 'android', runtimeVersion: 'r1', clientId: 'phone-1', currentUpdateId: null };
  const latest = { id: 'new-id', createdAt: new Date(), intervalSeconds: null };

  it('gives nothing when nothing was published for this app build', async () => {
    const { subject, devices } = await setup();
    await expect(subject.next(request)).resolves.toBeNull();
    expect(devices.upsert).toHaveBeenCalledWith(expect.objectContaining({ clientId: 'phone-1' }), ['clientId']);
  });

  it('gives nothing to a phone that already runs the latest', async () => {
    const { subject, updates } = await setup();
    updates.findOne.mockResolvedValue(latest);
    await expect(subject.next({ ...request, currentUpdateId: 'new-id' })).resolves.toBeNull();
    expect(updates.createQueryBuilder).not.toHaveBeenCalled();
  });

  it('gives an older phone the latest when a turn is free', async () => {
    const { subject, updates, devices } = await setup();
    updates.findOne.mockResolvedValue(latest);
    await expect(subject.next(request)).resolves.toBe(latest);
    expect(devices.update).toHaveBeenCalledWith({ clientId: 'phone-1' }, { grantedUpdateId: 'new-id' });
  });

  it('makes a phone wait when every turn so far is taken', async () => {
    const { subject, updates, devices } = await setup();
    updates.findOne.mockResolvedValue(latest);
    updates.builder.execute.mockResolvedValue({ affected: 0 });
    await expect(subject.next(request)).resolves.toBeNull();
    expect(devices.update).not.toHaveBeenCalled();
  });

  it('offers it again, without a new turn, after a download that was cut off', async () => {
    const { subject, updates, devices } = await setup();
    updates.findOne.mockResolvedValue(latest);
    devices.findOneBy.mockResolvedValue({ grantedUpdateId: 'new-id' });
    await expect(subject.next(request)).resolves.toBe(latest);
    expect(updates.createQueryBuilder).not.toHaveBeenCalled();
  });

  const dto = { platform: 'android' as const, runtimeVersion: 'r1', expoClient: '{"name":"Timo"}', assets: '[{"key":"img","ext":"png"}]' };
  const files = [
    { originalname: 'bundle', buffer: Buffer.from('code') },
    { originalname: 'img', buffer: Buffer.from('picture') },
  ];

  it('stores the files and numbers the new update after the last', async () => {
    const { subject, updates, files: stored, devices } = await setup();
    updates.findOne.mockResolvedValue({ number: 6 });
    devices.countBy.mockResolvedValue(720);
    await expect(subject.publish(dto, files)).resolves.toMatchObject({ number: 7, compatibleDevices: 720, intervalSeconds: 120 });
    expect(stored.builder.values).toHaveBeenCalledTimes(2);
    expect(updates.insert).toHaveBeenCalledWith(expect.objectContaining({ number: 7, intervalSeconds: null }));
  });

  it('keeps a chosen pace', async () => {
    const { subject, updates } = await setup();
    await subject.publish({ ...dto, everyMinutes: 2 }, files);
    expect(updates.insert).toHaveBeenCalledWith(expect.objectContaining({ number: 1, intervalSeconds: 120 }));
  });

  it('refuses an upload with a file missing', async () => {
    const { subject, updates } = await setup();
    await expect(subject.publish(dto, files.slice(0, 1))).rejects.toThrow(BadRequestException);
    expect(updates.insert).not.toHaveBeenCalled();
  });

  it('refuses an asset list that is not one', async () => {
    const { subject } = await setup();
    await expect(subject.publish({ ...dto, assets: '{}' }, files)).rejects.toThrow(BadRequestException);
  });

  it('answers 404 for a missing file or update', async () => {
    const { subject, updates } = await setup();
    updates.delete.mockResolvedValue({ affected: 0 });
    await expect(subject.file('nope')).rejects.toThrow(NotFoundException);
    await expect(subject.remove('nope')).rejects.toThrow(NotFoundException);
  });

  it('lists how far each update has reached', async () => {
    const { subject, updates, devices } = await setup();
    updates.find.mockResolvedValue([{ id: 'a', number: 1, platform: 'android', runtimeVersion: 'r1', granted: 3 }]);
    devices.countBy.mockResolvedValueOnce(2).mockResolvedValueOnce(10);
    await expect(subject.list()).resolves.toMatchObject([{ number: 1, sentTo: 3, installedOn: 2, compatibleDevices: 10 }]);
  });
});
