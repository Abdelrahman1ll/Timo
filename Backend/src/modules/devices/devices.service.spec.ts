import { NotFoundException } from '@nestjs/common';
import { build } from '../../../test/support/mocks';
import { DevicesService } from './devices.service';
import { Device } from './entities/device.entity';

describe('DevicesService', () => {
  it('does not touch another user device', async () => {
    const { subject, repo } = await build(DevicesService, [Device]);
    repo(Device).existsBy.mockResolvedValue(false);
    await expect(subject.update('u1', 'd9', { pushToken: 'x' })).rejects.toThrow(NotFoundException);
    expect(repo(Device).update).not.toHaveBeenCalled();
  });

  it('takes a push token away from any other device', async () => {
    const { subject, repo } = await build(DevicesService, [Device]);
    repo(Device).findOneBy.mockResolvedValue({ id: 'd1' });
    await subject.update('u1', 'd1', { pushToken: 'token' });
    expect(repo(Device).update).toHaveBeenNthCalledWith(1, expect.anything(), { pushToken: null });
  });

  it('answers 404 when removing a missing device', async () => {
    const { subject, repo } = await build(DevicesService, [Device]);
    repo(Device).delete.mockResolvedValue({ affected: 0 });
    await expect(subject.remove('u1', 'd9')).rejects.toThrow('Device not found');
  });
});
