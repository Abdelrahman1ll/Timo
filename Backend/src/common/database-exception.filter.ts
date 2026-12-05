import { ArgumentsHost, Catch, ConflictException, HttpException, NotFoundException } from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import { QueryFailedError } from 'typeorm';
import { databaseErrorCode, FOREIGN_KEY_VIOLATION, UNIQUE_VIOLATION } from '../database/errors';

/** Maps database constraint errors to HTTP errors without leaking query details. */
@Catch(QueryFailedError)
export class DatabaseExceptionFilter extends BaseExceptionFilter {
  catch(error: QueryFailedError, host: ArgumentsHost) {
    const mapped: Record<string, HttpException> = {
      [UNIQUE_VIOLATION]: new ConflictException('A record with the same unique value already exists'),
      [FOREIGN_KEY_VIOLATION]: new NotFoundException('A referenced record does not exist'),
    };
    super.catch(mapped[databaseErrorCode(error) ?? ''] ?? error, host);
  }
}
