import 'dotenv/config';
import { createConnection } from 'mysql2/promise';
import { databaseEnv } from '../config/env';
import { driverOptions } from './connection';

/** Creates the configured database if it is missing; the tables come from the migrations. */
async function createDatabase() {
  const env = databaseEnv(process.env);
  const connection = await createConnection({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USERNAME,
    password: env.DB_PASSWORD,
    ...driverOptions(env),
  });
  try {
    await connection.query('CREATE DATABASE IF NOT EXISTS ?? CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_as_cs', [env.DB_DATABASE]);
    console.log(`Database "${env.DB_DATABASE}" is ready`);
  } finally {
    await connection.end();
  }
}

createDatabase().catch((error: Error) => {
  console.error(`Could not create the database: ${error.message}`);
  process.exitCode = 1;
});
