import { Injectable } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThan, Not, Repository, type FindOptionsWhere } from 'typeorm';
import { found } from '../../common/ownership';
import { deleteRow, insertIfMissing, insertRow } from '../../database/queries';
import { Device } from '../devices/entities/device.entity';
import { UserSettings } from '../settings/entities/user-settings.entity';
import { User } from '../users/entities/user.entity';
import type { AnnouncementDto } from './dto/announcement.dto';
import type { ListNotificationsDto } from './dto/list-notifications.dto';
import type { ReportDeliveriesDto } from './dto/report-deliveries.dto';
import { NotificationDelivery } from './entities/notification-delivery.entity';
import { Notification } from './entities/notification.entity';
import { PushService, type PushMessage } from './helpers/push.service';
import { RealtimeGateway } from './helpers/realtime.gateway';

const RETENTION_DAYS = 90;

@Injectable()
export class NotificationsService {
  constructor(
    @InjectRepository(Notification) private readonly notifications: Repository<Notification>,
    @InjectRepository(NotificationDelivery) private readonly deliveries: Repository<NotificationDelivery>,
    @InjectRepository(Device) private readonly devices: Repository<Device>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly push: PushService,
    private readonly realtime: RealtimeGateway,
  ) {}

  /** Newest first, paged by the id of the last item already seen. */
  async list(userId: string, { limit = 30, cursor }: ListNotificationsDto) {
    let where: FindOptionsWhere<Notification>[] | null = [{ userId }];
    if (cursor) {
      const last = await this.notifications.findOneBy({ id: cursor, userId });
      where = last
        ? [
            { userId, createdAt: LessThan(last.createdAt) },
            { userId, createdAt: last.createdAt, id: LessThan(last.id) },
          ]
        : null;
    }
    const [rows, unread] = await Promise.all([
      where ? this.notifications.find({ where, order: { createdAt: 'DESC', id: 'DESC' }, take: limit + 1 }) : [],
      this.notifications.countBy({ userId, readAt: IsNull() }),
    ]);
    const items = rows.slice(0, limit);
    return { items, unread, nextCursor: rows.length > limit ? items[items.length - 1].id : null };
  }

  async markRead(userId: string, id: string) {
    const { affected } = await this.notifications.update({ id, userId }, { readAt: new Date() });
    found(affected || null, 'Notification');
  }

  async markAllRead(userId: string) {
    await this.notifications.update({ userId, readAt: IsNull() }, { readAt: new Date() });
  }

  /** Stores an alert once and sends it to the user's connected and registered devices. */
  async alert(
    userId: string,
    alert: { type: Notification['type']; title: string; body: string; data: Record<string, string>; dedupeKey: string },
  ) {
    await insertIfMissing(this.notifications, { userId, ...alert });
    const notification = await this.notifications.findOneByOrFail({ userId, dedupeKey: alert.dedupeKey });
    const { affected } = await this.notifications.update({ id: notification.id, pushedAt: IsNull() }, { pushedAt: new Date() });
    if (affected) {
      const { title, body, data, dedupeKey } = alert;
      await this.pushToUser(
        userId,
        {
          title,
          body,
          // The key is the notification identifier, so push and socket show it once.
          data: { ...data, key: dedupeKey, speechText: title },
          reminder: { tag: dedupeKey, channelId: 'reminders-s1v1', categoryId: 'timo.family', sound: true },
        },
        { notificationId: notification.id },
      );
    }
    return notification;
  }

  remove(userId: string, id: string) {
    return deleteRow(this.notifications, { id, userId }, 'Notification');
  }

  /** Devices report what their local scheduler showed, so history spans all devices. */
  async reportDeliveries(userId: string, { deviceId, items }: ReportDeliveriesDto) {
    found((await this.devices.existsBy({ id: deviceId, userId })) || null, 'Device');
    for (const { status, dedupeKey, type, title, body, data } of items) {
      await insertIfMissing(this.notifications, { userId, dedupeKey, type, title, body, data });
      const { id } = await this.notifications.findOneByOrFail({ userId, dedupeKey });
      const key = { notificationId: id, deviceId, channel: 'LOCAL' as const };
      const { affected } = await this.deliveries.update(key, { status });
      if (!affected) await this.deliveries.insert({ ...key, status });
    }
    return { accepted: items.length };
  }

  async announce({ title, body }: AnnouncementDto) {
    // Users without saved settings keep the default, which is to receive announcements.
    const recipients = await this.users
      .createQueryBuilder('user')
      .leftJoin(UserSettings, 'settings', 'settings.userId = user.id')
      .where('settings.userId IS NULL OR settings.announcements = true')
      .select('user.id')
      .getMany();
    let pushed = 0;
    for (const { id: userId } of recipients) {
      const { id } = await insertRow(this.notifications, { userId, type: 'ANNOUNCEMENT', title, body });
      pushed += await this.pushToUser(userId, { title, body, data: { type: 'ANNOUNCEMENT' } }, { notificationId: id });
    }
    return { users: recipients.length, pushed };
  }

  /** A targeted message sent by an authenticated administrator. */
  async messageUser(userId: string, title: string, body: string) {
    const { id } = await insertRow(this.notifications, { userId, type: 'ANNOUNCEMENT', title, body });
    const pushed = await this.pushToUser(userId, { title, body, data: { type: 'ANNOUNCEMENT' } }, { notificationId: id });
    return { pushed };
  }

  /** A wordless hint to the open apps that something changed; nothing is pushed to closed ones. */
  nudge(userId: string, data: Record<string, string>) {
    return this.realtime.send(userId, { data });
  }

  isOnline(userId: string, deviceId: string) {
    return this.realtime.connected(userId, deviceId);
  }

  /**
   * Sends to the open apps over Socket.IO and to every registered device by push.
   * Returns the number of devices the push provider accepted the message for.
   */
  async pushToUser(
    userId: string,
    message: PushMessage,
    options: { exceptDeviceId?: string | null; notificationId?: string } = {},
  ): Promise<number> {
    await this.realtime.send(userId, message, options.exceptDeviceId);
    const devices = await this.devices.find({
      where: { userId, pushToken: Not(IsNull()), ...(options.exceptDeviceId ? { id: Not(options.exceptDeviceId) } : {}) },
      select: { id: true, platform: true, pushToken: true },
    });
    let accepted = 0;
    for (const device of devices) {
      const result = await this.push.send(device.platform, device.pushToken!, message);
      if (result.ok) accepted++;
      if (result.invalidToken) await this.devices.update({ id: device.id }, { pushToken: null });
      if (options.notificationId) {
        await this.deliveries.insert({
          notificationId: options.notificationId,
          deviceId: device.id,
          channel: 'PUSH',
          status: result.ok ? 'SENT' : 'FAILED',
          providerId: result.providerId ?? null,
          error: result.error ?? null,
        });
      }
    }
    return accepted;
  }

  /** Sends a data-only message to exactly one registered device, without broadcasting it over sockets. */
  async pushToDevice(userId: string, deviceId: string, message: PushMessage): Promise<boolean> {
    const device = await this.devices.findOne({
      where: { id: deviceId, userId, pushToken: Not(IsNull()) },
      select: { id: true, platform: true, pushToken: true },
    });
    if (!device?.pushToken) return false;
    const result = await this.push.send(device.platform, device.pushToken, message);
    if (result.invalidToken) await this.devices.update({ id: device.id }, { pushToken: null });
    return result.ok;
  }

  @Cron(CronExpression.EVERY_DAY_AT_3AM)
  async prune() {
    await this.notifications.delete({ createdAt: LessThan(new Date(Date.now() - RETENTION_DAYS * 86_400_000)) });
  }
}
