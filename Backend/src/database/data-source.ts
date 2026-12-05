import 'dotenv/config';
import 'reflect-metadata';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { connectionOptions } from './connection';

/** Used by the TypeORM command line to generate and run migrations from the built files. */
export default new DataSource({
  ...connectionOptions(process.env.DATABASE_URL ?? ''),
  entities: [join(__dirname, '../modules/*/entities/*.entity.js')],
  migrations: [join(__dirname, 'migrations/*.js')],
});
