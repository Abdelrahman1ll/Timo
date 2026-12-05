import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { AdminKeyGuard } from './admin-key.guard';

const request = (key?: string) =>
  ({ switchToHttp: () => ({ getRequest: () => ({ headers: { 'x-admin-key': key } }) }) }) as unknown as ExecutionContext;
const guard = (expected: string) => new AdminKeyGuard({ get: () => expected } as unknown as ConfigService<never, true>);

describe('AdminKeyGuard', () => {
  it('lets only the configured key through', () => {
    expect(guard('secret').canActivate(request('secret'))).toBe(true);
    expect(() => guard('secret').canActivate(request('nope'))).toThrow(ForbiddenException);
  });

  it('is closed when no key is configured', () => {
    expect(() => guard('').canActivate(request(''))).toThrow(ForbiddenException);
  });
});
