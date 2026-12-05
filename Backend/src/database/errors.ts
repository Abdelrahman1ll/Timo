import { QueryFailedError } from 'typeorm';

/** PostgreSQL error code of a failed query, if that is what `error` is. */
export function databaseErrorCode(error: unknown): string | undefined {
  return error instanceof QueryFailedError ? (error.driverError as { code?: string }).code : undefined;
}

export const UNIQUE_VIOLATION = '23505';
export const FOREIGN_KEY_VIOLATION = '23503';
