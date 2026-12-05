import { QueryFailedError } from 'typeorm';

/** MySQL error code of a failed query, if that is what `error` is. */
export function databaseErrorCode(error: unknown): string | undefined {
  return error instanceof QueryFailedError ? (error.driverError as { code?: string }).code : undefined;
}

export const UNIQUE_VIOLATION = 'ER_DUP_ENTRY';
export const FOREIGN_KEY_VIOLATION = 'ER_NO_REFERENCED_ROW_2';
