import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, timingSafeEqual } from 'node:crypto';
import type { Env } from '../../../config/env';

const digest = (value: string) => createHash('sha256').update(value).digest();

@Injectable()
export class AdminKeyGuard implements CanActivate {
  constructor(private readonly config: ConfigService<Env, true>) {}

  canActivate(context: ExecutionContext): boolean {
    const expected = this.config.get('ADMIN_API_KEY', { infer: true });
    const given = String(context.switchToHttp().getRequest().headers['x-admin-key'] ?? '');
    if (!expected || !timingSafeEqual(digest(given), digest(expected))) throw new ForbiddenException();
    return true;
  }
}
