import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import type { Env } from '../config/env';

/**
 * Shared hosting stops the app after five minutes without a request, and the timers that notice a
 * silent child's phone stop with it. A request to its own public address counts as one.
 */
@Injectable()
export class KeepAwake {
  private readonly logger = new Logger(KeepAwake.name);

  constructor(private readonly config: ConfigService<Env, true>) {}

  @Cron('0 */4 * * * *')
  async ping() {
    const url = this.config.get('PUBLIC_URL', { infer: true });
    if (!url) return;
    await fetch(`${url}/api/v1/health`, { signal: AbortSignal.timeout(10_000) }).catch((error: Error) =>
      this.logger.warn(`Keep-awake request failed: ${error.message}`),
    );
  }
}
