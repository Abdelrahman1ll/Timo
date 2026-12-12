import { randomBytes } from 'node:crypto';

export interface DatabaseEnv {
  DB_HOST: string;
  DB_PORT: number;
  DB_USERNAME: string;
  DB_PASSWORD: string;
  DB_DATABASE: string;
  DB_SSL: boolean;
  DB_SYNCHRONIZE: boolean;
  DB_MIGRATIONS_RUN: boolean;
}

export interface Env extends DatabaseEnv {
  NODE_ENV: string;
  PORT: number;
  PUBLIC_URL: string;
  JWT_ACCESS_SECRET: string;
  JWT_ACCESS_TTL: number;
  REFRESH_TOKEN_DAYS: number;
  CORS_ORIGINS: string;
  SWAGGER_ENABLED: string;
  ADMIN_API_KEY: string;
  ADMIN_EMAIL: string;
  ADMIN_PASSWORD: string;
  ADMIN_NAME: string;
  FIREBASE_SERVICE_ACCOUNT_FILE: string;
  FIREBASE_SERVICE_ACCOUNT_BASE64: string;
  APNS_KEY_FILE: string;
  APNS_KEY_ID: string;
  APNS_TEAM_ID: string;
  APNS_BUNDLE_ID: string;
  APNS_PRODUCTION: string;
  LIVE_ICE_SERVERS: string;
  TURN_URLS: string;
  TURN_SHARED_SECRET: string;
  TURN_CREDENTIAL_TTL_SECONDS: number;
  SMTP_HOST: string;
  SMTP_PORT: number;
  SMTP_USER: string;
  SMTP_PASSWORD: string;
  SMTP_FROM: string;
  GOOGLE_TTS_API_KEY: string;
  TTS_VOICE_EN: string;
  TTS_VOICE_AR: string;
}

function required(raw: Record<string, unknown>, key: string): string {
  const value = String(raw[key] ?? '').trim();
  if (!value) throw new Error(`Missing required environment variable ${key}`);
  return value;
}

function positiveInt(raw: Record<string, unknown>, key: string, fallback: number): number {
  const value = Number(raw[key] || fallback);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`Environment variable ${key} must be a positive integer`);
  }
  return value;
}

function flag(raw: Record<string, unknown>, key: string): boolean {
  const value = String(raw[key] || 'false');
  if (value !== 'true' && value !== 'false') throw new Error(`Environment variable ${key} must be "true" or "false"`);
  return value === 'true';
}

/** The database settings alone, which is all the migration command line needs. */
export function databaseEnv(raw: Record<string, unknown>): DatabaseEnv {
  const text = (key: string, fallback: string) => String(raw[key] || fallback);
  const type = text('DB_TYPE', 'mysql');
  if (type !== 'mysql') throw new Error(`Environment variable DB_TYPE must be "mysql", not "${type}"`);
  const synchronize = flag(raw, 'DB_SYNCHRONIZE');
  if (synchronize && raw.NODE_ENV === 'production') throw new Error('DB_SYNCHRONIZE must be "false" in production');
  return {
    DB_HOST: text('DB_HOST', 'localhost'),
    DB_PORT: positiveInt(raw, 'DB_PORT', 3306),
    DB_USERNAME: text('DB_USERNAME', 'root'),
    DB_PASSWORD: text('DB_PASSWORD', ''),
    DB_DATABASE: required(raw, 'DB_DATABASE'),
    DB_SSL: flag(raw, 'DB_SSL'),
    DB_SYNCHRONIZE: synchronize,
    DB_MIGRATIONS_RUN: flag(raw, 'DB_MIGRATIONS_RUN'),
  };
}

/**
 * Without a configured key a random one is made for this run. Access tokens signed before a restart then
 * stop working and the app renews them with its refresh token. Servers that run side by side must share
 * a configured JWT_ACCESS_SECRET.
 */
function accessSecret(raw: Record<string, unknown>): string {
  const secret = String(raw.JWT_ACCESS_SECRET ?? '').trim();
  if (!secret) return randomBytes(48).toString('base64url');
  if (secret.length < 32) throw new Error('JWT_ACCESS_SECRET must be at least 32 characters');
  return secret;
}

/**
 * Hosting panels store a value exactly as typed, so `"Admin@123456"` would keep its quotes
 * and a pasted value its trailing spaces. Both are removed from the admin credentials.
 */
function credential(raw: Record<string, unknown>, key: string): string {
  const value = String(raw[key] ?? '').trim();
  const quoted = value.length >= 2 && (value[0] === '"' || value[0] === "'") && value.endsWith(value[0]);
  return (quoted ? value.slice(1, -1) : value).trim();
}

/** Fails fast at boot instead of at the first request that needs a missing value. */
export function validateEnv(raw: Record<string, unknown>): Env {
  const text = (key: string, fallback = '') => String(raw[key] ?? fallback);
  const turnUrls = text('TURN_URLS').trim();
  const turnSharedSecret = text('TURN_SHARED_SECRET').trim();
  if (turnUrls && turnSharedSecret.length < 32) {
    throw new Error('TURN_SHARED_SECRET must be at least 32 characters when TURN_URLS is set');
  }
  const turnCredentialTtl = positiveInt(raw, 'TURN_CREDENTIAL_TTL_SECONDS', 3600);
  if (turnUrls && turnCredentialTtl < 1800) {
    throw new Error('TURN_CREDENTIAL_TTL_SECONDS must be at least 1800 for live sessions');
  }
  return {
    NODE_ENV: text('NODE_ENV', 'development'),
    PORT: positiveInt(raw, 'PORT', 3000),
    ...databaseEnv(raw),
    // The server's own address, to keep a sleeping host awake; never set while developing or testing.
    PUBLIC_URL: ['development', 'test'].includes(text('NODE_ENV', 'development'))
      ? ''
      : text('PUBLIC_URL', 'https://diligent-seashell-okapi-85.hostingersite.com').replace(/\/+$/, ''),
    JWT_ACCESS_SECRET: accessSecret(raw),
    JWT_ACCESS_TTL: positiveInt(raw, 'JWT_ACCESS_TTL', 900),
    REFRESH_TOKEN_DAYS: positiveInt(raw, 'REFRESH_TOKEN_DAYS', 30),
    CORS_ORIGINS: text('CORS_ORIGINS'),
    SWAGGER_ENABLED: text('SWAGGER_ENABLED', 'false'),
    ADMIN_API_KEY: text('ADMIN_API_KEY'),
    ADMIN_EMAIL: credential(raw, 'ADMIN_EMAIL'),
    ADMIN_PASSWORD: credential(raw, 'ADMIN_PASSWORD'),
    ADMIN_NAME: credential(raw, 'ADMIN_NAME') || 'Timo Admin',
    FIREBASE_SERVICE_ACCOUNT_FILE: text('FIREBASE_SERVICE_ACCOUNT_FILE'),
    FIREBASE_SERVICE_ACCOUNT_BASE64: text('FIREBASE_SERVICE_ACCOUNT_BASE64'),
    APNS_KEY_FILE: text('APNS_KEY_FILE'),
    APNS_KEY_ID: text('APNS_KEY_ID'),
    APNS_TEAM_ID: text('APNS_TEAM_ID'),
    APNS_BUNDLE_ID: text('APNS_BUNDLE_ID', 'com.timo.app'),
    APNS_PRODUCTION: text('APNS_PRODUCTION', 'false'),
    LIVE_ICE_SERVERS: text('LIVE_ICE_SERVERS'),
    TURN_URLS: turnUrls,
    TURN_SHARED_SECRET: turnSharedSecret,
    TURN_CREDENTIAL_TTL_SECONDS: turnCredentialTtl,
    SMTP_HOST: text('SMTP_HOST'),
    SMTP_PORT: positiveInt(raw, 'SMTP_PORT', 587),
    SMTP_USER: text('SMTP_USER'),
    SMTP_PASSWORD: text('SMTP_PASSWORD'),
    SMTP_FROM: text('SMTP_FROM'),
    GOOGLE_TTS_API_KEY: text('GOOGLE_TTS_API_KEY'),
    TTS_VOICE_EN: text('TTS_VOICE_EN', 'en-US-Neural2-F'),
    TTS_VOICE_AR: text('TTS_VOICE_AR', 'ar-XA-Neural2-D'),
  };
}
