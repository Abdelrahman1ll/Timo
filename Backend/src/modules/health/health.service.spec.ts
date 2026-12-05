import { ServiceUnavailableException } from '@nestjs/common';
import { build } from '../../../test/support/mocks';
import { HealthService } from './health.service';

describe('HealthService', () => {
  it('is ok while the database answers', async () => {
    const { subject } = await build(HealthService, []);
    await expect(subject.check()).resolves.toMatchObject({ status: 'ok' });
  });

  it('is unavailable when the database does not', async () => {
    const { subject, dataSource } = await build(HealthService, []);
    dataSource.query.mockRejectedValue(new Error('down'));
    await expect(subject.check()).rejects.toThrow(ServiceUnavailableException);
  });
});
