import { databaseEnv, validateEnv } from './env';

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

describe('validateEnv', () => {
  const secretFor = (JWT_ACCESS_SECRET?: string) => validateEnv({ DB_DATABASE: 'timo', JWT_ACCESS_SECRET }).JWT_ACCESS_SECRET;

  it('makes a different signing key on each start when none is configured', () => {
    expect(secretFor()).toHaveLength(64);
    expect(secretFor('')).not.toBe(secretFor(''));
  });

  it('keeps a configured key and refuses a short one', () => {
    expect(secretFor('k'.repeat(32))).toBe('k'.repeat(32));
    expect(() => secretFor('short')).toThrow('JWT_ACCESS_SECRET');
  });

  it('has no mail server unless one is configured', () => {
    const env = validateEnv({ DB_DATABASE: 'timo' });
    expect([env.SMTP_HOST, env.SMTP_PORT]).toEqual(['', 587]);
    expect(validateEnv({ DB_DATABASE: 'timo', SMTP_HOST: 'smtp.example.com', SMTP_PORT: '465' }).SMTP_PORT).toBe(465);
  });

  it('requires a strong TURN REST secret and a session-length credential lifetime', () => {
    expect(() => validateEnv({ DB_DATABASE: 'timo', TURN_URLS: 'turn:turn.example.com' })).toThrow('TURN_SHARED_SECRET');
    expect(() =>
      validateEnv({
        DB_DATABASE: 'timo',
        TURN_URLS: 'turn:turn.example.com',
        TURN_SHARED_SECRET: 's'.repeat(32),
        TURN_CREDENTIAL_TTL_SECONDS: '900',
      }),
    ).toThrow('TURN_CREDENTIAL_TTL_SECONDS');
    expect(
      validateEnv({ DB_DATABASE: 'timo', TURN_URLS: 'turn:turn.example.com', TURN_SHARED_SECRET: 's'.repeat(32) }),
    ).toMatchObject({ TURN_CREDENTIAL_TTL_SECONDS: 3600 });
  });

  it('strips quotes and spaces a hosting panel keeps around the admin credentials', () => {
    const env = validateEnv({ DB_DATABASE: 'timo', ADMIN_EMAIL: ' "admin@timo.app" ', ADMIN_PASSWORD: "'Admin@123456' " });
    expect([env.ADMIN_EMAIL, env.ADMIN_PASSWORD, env.ADMIN_NAME]).toEqual(['admin@timo.app', 'Admin@123456', 'Timo Admin']);
  });
});
