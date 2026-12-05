import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { build, stub, user } from '../../../test/support/mocks';
import { AppGroup } from '../applications/entities/app-group.entity';
import { Application } from '../applications/entities/application.entity';
import { SyncService } from '../sync/sync.service';
import { AppLimitsService } from './app-limits.service';
import { AppLimit } from './entities/app-limit.entity';
import { LimitException } from './entities/limit-exception.entity';

describe('AppLimitsService', () => {
  const setup = () =>
    build(AppLimitsService, [AppLimit, LimitException, Application, AppGroup], [stub(SyncService, { bump: jest.fn() })]);
  const grant = { clientId: 'c1', grantedAt: '2026-12-05T10:00:00Z', localDate: '2026-12-05' };

  it('needs a budget or a blocked window', async () => {
    const { subject } = await setup();
    await expect(subject.create(user, { scope: 'APP', applicationId: 'a1' })).rejects.toThrow(BadRequestException);
  });

  it('stops exceptions at the daily cap', async () => {
    const { subject, repo } = await setup();
    repo(AppLimit).findOneBy.mockResolvedValue({ id: 'l1', allowExceptions: true, maxExceptionsPerDay: 1 });
    repo(LimitException).countBy.mockResolvedValue(1);
    await expect(subject.grantException(user, 'l1', grant)).rejects.toThrow(ForbiddenException);
  });

  it('ends an exception after the length the limit allows', async () => {
    const { subject, repo } = await setup();
    repo(AppLimit).findOneBy.mockResolvedValue({ id: 'l1', allowExceptions: true, maxExceptionsPerDay: 3, exceptionMinutes: 5 });
    await subject.grantException(user, 'l1', grant);
    expect(repo(LimitException).insert).toHaveBeenCalledWith(
      expect.objectContaining({ expiresAt: new Date('2026-12-05T10:05:00Z') }),
    );
  });
});
