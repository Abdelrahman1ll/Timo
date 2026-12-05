import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { AlarmsService } from '../alarms.service';

/** Rings scheduled and repeating alarms as they fall due. */
@Injectable()
export class AlarmDispatcher {
  private readonly logger = new Logger(AlarmDispatcher.name);
  private running = false;

  constructor(private readonly alarms: AlarmsService) {}

  @Cron(CronExpression.EVERY_MINUTE)
  async tick() {
    if (this.running) return;
    this.running = true;
    try {
      await this.alarms.dispatchDue(new Date());
    } catch (error) {
      this.logger.error(`Alarm dispatch failed: ${(error as Error).message}`);
    } finally {
      this.running = false;
    }
  }
}
