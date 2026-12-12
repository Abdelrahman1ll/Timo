import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { cert, deleteApp, initializeApp, type App } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import { existsSync, readFileSync } from 'node:fs';
import { connect, constants } from 'node:http2';
import type { Env } from '../../../config/env';

export interface PushMessage {
  /** Omit title and body for a silent, data-only message. */
  title?: string;
  body?: string;
  data: Record<string, string>;
  /** A reminder that must look and behave like the app's own local notification. */
  reminder?: { tag: string; channelId: string; categoryId: string; sound: boolean; ttlSeconds?: number };
}

/** A reminder delivered much later than this is only noise. */
const REMINDER_TTL_SECONDS = 3600;

/**
 * Android gets reminders as data-only messages: expo-notifications then builds the
 * notification itself, with the app closed too, using our channel, buttons and identifier.
 */
export function fcmMessage({ title, body, data, reminder }: PushMessage) {
  if (reminder) {
    return {
      data: {
        title: title ?? '',
        message: body ?? '',
        tag: reminder.tag,
        channelId: reminder.channelId,
        categoryId: reminder.categoryId,
        body: JSON.stringify(data),
      },
      android: { priority: 'high' as const, ttl: (reminder.ttlSeconds ?? REMINDER_TTL_SECONDS) * 1000 },
    };
  }
  return { data, ...(title ? { notification: { title, body } } : {}), android: { priority: 'high' as const } };
}

export function apnsRequest({ title, body, data, reminder }: PushMessage, nowMs = Date.now()) {
  const silent = !title;
  const aps = silent
    ? { 'content-available': 1 }
    : {
        alert: { title, body },
        ...(reminder ? { category: reminder.categoryId, 'content-available': 1 } : {}),
        ...(!reminder || reminder.sound ? { sound: 'default' } : {}),
      };
  const headers: Record<string, string> = {
    'apns-push-type': silent ? 'background' : 'alert',
    'apns-priority': silent ? '5' : '10',
    ...(reminder
      ? { 'apns-collapse-id': reminder.tag, 'apns-expiration': String(Math.floor(nowMs / 1000) + (reminder.ttlSeconds ?? REMINDER_TTL_SECONDS)) }
      : {}),
  };
  // expo-notifications exposes `body` as the notification data.
  return { headers, payload: JSON.stringify({ aps, body: data }) };
}

export interface PushResult {
  ok: boolean;
  providerId?: string;
  error?: string;
  /** The provider says this token will never work again. */
  invalidToken?: boolean;
}

@Injectable()
export class PushService implements OnModuleDestroy {
  private readonly logger = new Logger(PushService.name);
  private readonly firebase: App | null = null;
  private apnsToken: { value: string; issuedAt: number } | null = null;

  constructor(
    private readonly config: ConfigService<Env, true>,
    private readonly jwt: JwtService,
  ) {
    const file = config.get('FIREBASE_SERVICE_ACCOUNT_FILE', { infer: true });
    // A host that deploys from git has no secrets file, so the account can come in the environment.
    const encoded = config.get('FIREBASE_SERVICE_ACCOUNT_BASE64', { infer: true });
    const account = encoded ? Buffer.from(encoded, 'base64').toString('utf8') : file && existsSync(file) ? readFileSync(file, 'utf8') : '';
    if (account) {
      this.firebase = initializeApp({ credential: cert(JSON.parse(account)) }, 'timo');
    } else if (file) {
      this.logger.warn(`FCM service account file not found at "${file}": Android push messages will be recorded as failed`);
    } else {
      this.logger.warn('FCM is not configured: Android push messages will be recorded as failed');
    }
  }

  async onModuleDestroy() {
    if (this.firebase) await deleteApp(this.firebase);
  }

  send(platform: 'ANDROID' | 'IOS', token: string, message: PushMessage): Promise<PushResult> {
    return platform === 'ANDROID' ? this.sendFcm(token, message) : this.sendApns(token, message);
  }

  private async sendFcm(token: string, message: PushMessage): Promise<PushResult> {
    if (!this.firebase) return { ok: false, error: 'FCM is not configured' };
    try {
      const providerId = await getMessaging(this.firebase).send({ token, ...fcmMessage(message) });
      return { ok: true, providerId };
    } catch (error) {
      const code = (error as { code?: string }).code;
      return {
        ok: false,
        error: code ?? 'FCM request failed',
        invalidToken: code === 'messaging/registration-token-not-registered',
      };
    }
  }

  private apnsAuthToken(): string | null {
    const keyFile = this.config.get('APNS_KEY_FILE', { infer: true });
    const keyid = this.config.get('APNS_KEY_ID', { infer: true });
    const issuer = this.config.get('APNS_TEAM_ID', { infer: true });
    if (!keyFile || !keyid || !issuer) return null;
    const now = Date.now();
    // APNs rejects tokens older than an hour and throttles too-frequent renewal.
    if (!this.apnsToken || now - this.apnsToken.issuedAt > 40 * 60_000) {
      const value = this.jwt.sign({}, { privateKey: readFileSync(keyFile, 'utf8'), algorithm: 'ES256', keyid, issuer });
      this.apnsToken = { value, issuedAt: now };
    }
    return this.apnsToken.value;
  }

  private sendApns(token: string, message: PushMessage): Promise<PushResult> {
    const authToken = this.apnsAuthToken();
    if (!authToken) return Promise.resolve({ ok: false, error: 'APNs is not configured' });
    const production = this.config.get('APNS_PRODUCTION', { infer: true }) === 'true';
    const host = production ? 'https://api.push.apple.com' : 'https://api.sandbox.push.apple.com';
    const { headers: delivery, payload } = apnsRequest(message);

    return new Promise((resolve) => {
      const client = connect(host);
      const finish = (result: PushResult) => {
        client.close();
        resolve(result);
      };
      client.on('error', (error) => finish({ ok: false, error: error.message }));
      const request = client.request({
        [constants.HTTP2_HEADER_METHOD]: 'POST',
        [constants.HTTP2_HEADER_PATH]: `/3/device/${encodeURIComponent(token)}`,
        authorization: `bearer ${authToken}`,
        'apns-topic': this.config.get('APNS_BUNDLE_ID', { infer: true }),
        ...delivery,
      });
      let status = 0;
      let response = '';
      let providerId: string | undefined;
      request.setTimeout(10_000, () => finish({ ok: false, error: 'APNs request timed out' }));
      request.on('response', (headers) => {
        status = Number(headers[':status']);
        providerId = headers['apns-id'] as string | undefined;
      });
      request.on('data', (chunk) => (response += chunk));
      request.on('error', (error) => finish({ ok: false, error: error.message }));
      request.on('end', () =>
        finish(
          status === 200
            ? { ok: true, providerId }
            : { ok: false, error: `APNs ${status} ${response}`, invalidToken: status === 410 },
        ),
      );
      request.end(payload);
    });
  }
}
