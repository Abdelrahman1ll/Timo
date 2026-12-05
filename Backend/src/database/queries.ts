import type { FindOptionsWhere, ObjectLiteral, Repository } from 'typeorm';
import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { found } from '../common/ownership';
import { currentTimestamp } from './columns';
import { databaseErrorCode, UNIQUE_VIOLATION } from './errors';

/** DTO instances carry every declared property; only the ones actually given may be written. */
export const defined = <T extends object>(values: T) =>
  Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined)) as Partial<T>;

export const values = <T extends ObjectLiteral>(input: object) => defined(input) as QueryDeepPartialEntity<T>;

/** Left to itself TypeORM sets the update time on MySQL to whole seconds. */
function touched<T extends ObjectLiteral>(repo: Repository<T>, changes: object): Record<string, unknown> {
  const updatedAt = repo.metadata.updateDateColumn?.propertyName;
  return updatedAt ? { [updatedAt]: currentTimestamp, ...changes } : { ...changes };
}

/** Inserts and reads the row back, so database defaults appear in the response. */
export async function insertRow<T extends ObjectLiteral>(repo: Repository<T>, input: object): Promise<T> {
  const result = await repo.insert(values<T>(input));
  return repo.findOneByOrFail(result.identifiers[0] as FindOptionsWhere<T>);
}

/**
 * Inserts unless a row with the same unique key exists. INSERT IGNORE is not used:
 * it would also silence broken foreign keys and truncated values.
 */
export async function insertIfMissing<T extends ObjectLiteral>(repo: Repository<T>, input: object): Promise<void> {
  try {
    await repo.insert(values<T>(input));
  } catch (error) {
    if (databaseErrorCode(error) !== UNIQUE_VIOLATION) throw error;
  }
}

/**
 * Updates the row identified by `key`, inserting it if there is none. Only the given columns are
 * overwritten; a client-supplied id is used for new rows and never replaces an existing one.
 * ON DUPLICATE KEY UPDATE is not used: it cannot be limited to `key`, so a reused id
 * would overwrite whichever row holds it, even another user's.
 */
export async function upsertRow<T extends ObjectLiteral>(repo: Repository<T>, input: object, key: string[]): Promise<void> {
  const row = values<T>(input) as Record<string, unknown>;
  const where = Object.fromEntries(key.map((column) => [column, row[column]])) as FindOptionsWhere<T>;
  const changes = Object.fromEntries(Object.entries(row).filter(([column]) => column !== 'id' && !key.includes(column)));
  const set = touched(repo, changes) as QueryDeepPartialEntity<T>;
  if (!Object.keys(set).length) return insertIfMissing(repo, row);

  const overwrite = async () => (await repo.update(where, set)).affected;
  if (await overwrite()) return;
  try {
    await repo.insert(row as QueryDeepPartialEntity<T>);
  } catch (error) {
    // Either another request has just inserted the row, or some other unique value is taken.
    if (databaseErrorCode(error) !== UNIQUE_VIOLATION || !(await overwrite())) throw error;
  }
}

/** Updates rows matching `where` (which carries the owner) and returns the result; 404 if none. */
export async function updateRow<T extends ObjectLiteral>(
  repo: Repository<T>,
  where: FindOptionsWhere<T>,
  changes: object,
  what = 'Record',
): Promise<T> {
  const set = values<T>(changes);
  if (Object.keys(set).length) {
    const { affected } = await repo.update(where, touched(repo, set) as QueryDeepPartialEntity<T>);
    found(affected || null, what);
  }
  return found(await repo.findOneBy(where), what);
}

export async function deleteRow<T extends ObjectLiteral>(repo: Repository<T>, where: FindOptionsWhere<T>, what: string) {
  const { affected } = await repo.delete(where);
  found(affected || null, what);
}
