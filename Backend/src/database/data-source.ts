import 'dotenv/config';
import 'reflect-metadata';
import { join } from 'node:path';
import { DataSource } from 'typeorm';
import { databaseEnv } from '../config/env';
import { connectionOptions, recogniseJsonDefaults } from './connection';
import { migrations } from './migrations';

/** Used by the TypeORM command line to generate and run migrations from the built files. */
const dataSource = new DataSource({
  ...connectionOptions(databaseEnv(process.env)),
  // The command line changes the schema only through migrations.
  synchronize: false,
  entities: [join(__dirname, '../modules/*/entities/*.entity.js')],
  migrations,
});
recogniseJsonDefaults(dataSource);

export default dataSource;
