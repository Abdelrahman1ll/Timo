/** Shared by the running app and the migration command line. */
export const connectionOptions = (url: string) =>
  ({
    type: 'postgres',
    url,
    // gen_random_uuid() is built into PostgreSQL, so no extension has to be installed.
    uuidExtension: 'pgcrypto',
    installExtensions: false,
    // The schema only changes through migrations.
    synchronize: false,
  }) as const;
