import { databaseEnv } from './env';

describe('databaseEnv', () => {
  it('reads the MySQL settings, allowing an empty password', () => {
    const env = databaseEnv({ DB_TYPE: 'mysql', DB_PORT: '3307', DB_PASSWORD: '', DB_DATABASE: 'timo', DB_MIGRATIONS_RUN: 'true' });
    expect(env).toEqual({
      DB_HOST: 'localhost',
      DB_PORT: 3307,
      DB_USERNAME: 'root',
      DB_PASSWORD: '',
      DB_DATABASE: 'timo',
      DB_SSL: false,
      DB_SYNCHRONIZE: false,
      DB_MIGRATIONS_RUN: true,
    });
  });

  it('refuses another database, a missing name and synchronize in production', () => {
    expect(() => databaseEnv({ DB_TYPE: 'sqlite', DB_DATABASE: 'timo' })).toThrow('DB_TYPE');
    expect(() => databaseEnv({})).toThrow('DB_DATABASE');
    expect(() => databaseEnv({ DB_DATABASE: 'timo', DB_SYNCHRONIZE: 'true', NODE_ENV: 'production' })).toThrow('DB_SYNCHRONIZE');
  });
});
