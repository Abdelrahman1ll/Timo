import { applyDecorators } from '@nestjs/common';
import { CreateDateColumn, Generated, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/** Stored in UTC: every connection runs with a UTC session time zone. */
export const timestamp = { type: 'datetime', precision: 3 } as const;
export const currentTimestamp = () => 'CURRENT_TIMESTAMP(3)';

/** MySQL has no uuid type. Matching is case-insensitive, as ids may arrive in either case. */
export const uuid = { type: 'varchar', length: 36, charset: 'ascii', collation: 'ascii_general_ci' } as const;

/** Indexed and defaulted strings need a bounded type: MySQL allows neither on a plain TEXT column. */
export const varchar = (length: number) => ({ type: 'varchar', length }) as const;

/** MySQL has no array types. A default for a JSON column has to be an expression. */
export const jsonList = (...items: number[]) => ({ type: 'json', default: () => `(json_array(${items.join(',')}))` }) as const;

export const UuidKey = () => applyDecorators(PrimaryColumn(uuid), Generated('uuid'));
// TypeORM's own defaults carry six fraction digits, which MySQL rejects on a datetime(3) column.
export const created = { ...timestamp, default: currentTimestamp } as const;
export const updated = { ...created, onUpdate: 'CURRENT_TIMESTAMP(3)' } as const;
export const Created = () => CreateDateColumn(created);
export const Updated = () => UpdateDateColumn(updated);
