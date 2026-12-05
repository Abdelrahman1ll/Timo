import mysql from 'mysql2';
import type { DataSource } from 'typeorm';
import type { DatabaseEnv } from '../config/env';

/** mysql2 with every connection in UTC, so CURRENT_TIMESTAMP defaults agree with the dates the app writes. */
const driver: object = {
  ...mysql,
  createPool(options: mysql.PoolOptions) {
    const pool = mysql.createPool(options);
    // Queued ahead of the first query of each new connection.
    pool.on('connection', (connection) => connection.query("SET time_zone = '+00:00'"));
    return pool;
  },
};

/**
 * MySQL 8 logs in over an unencrypted connection by sending the password under the server's
 * public key. Fetching that key is only safe when no network lies between: this computer.
 */
export function authOptions({ DB_HOST, DB_SSL }: Pick<DatabaseEnv, 'DB_HOST' | 'DB_SSL'>) {
  if (DB_SSL) return { ssl: {} };
  return { extra: { allowPublicKeyRetrieval: ['localhost', '127.0.0.1', '::1'].includes(DB_HOST) } };
}

/** The same settings as mysql2 itself takes them. */
export function driverOptions(env: Pick<DatabaseEnv, 'DB_HOST' | 'DB_SSL'>) {
  const { ssl, extra } = authOptions(env);
  return { ...(ssl ? { ssl } : {}), ...extra };
}

/** Shared by the running app and the migration command line. */
export const connectionOptions = (env: DatabaseEnv) =>
  ({
    ...authOptions(env),
    type: 'mysql',
    driver,
    host: env.DB_HOST,
    port: env.DB_PORT,
    username: env.DB_USERNAME,
    password: env.DB_PASSWORD,
    database: env.DB_DATABASE,
    timezone: 'Z',
    // MySQL defaults to REPEATABLE READ, whose gap locks make concurrent upserts deadlock.
    isolationLevel: 'READ COMMITTED',
    synchronize: env.DB_SYNCHRONIZE,
  }) as const;

/** MySQL reports an expression default without its outer parentheses. */
export const sameExpression = (value?: string) => value?.replace(/^\((json_array\(.*\))\)$/, '$1');

/** Without this `migration:generate` reports every JSON column default as changed, on every run. */
export function recogniseJsonDefaults(dataSource: DataSource) {
  const driver = dataSource.driver as unknown as { compareDefaultValues(entity?: string, database?: string): boolean };
  const compare = driver.compareDefaultValues.bind(driver);
  driver.compareDefaultValues = (entity, database) =>
    compare(sameExpression(entity), database?.replace(/^'(json_array\(.*\))'$/, '$1'));
}
