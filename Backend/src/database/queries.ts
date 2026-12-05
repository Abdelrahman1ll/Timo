import type { FindOptionsWhere, ObjectLiteral, Repository } from 'typeorm';
import type { QueryDeepPartialEntity } from 'typeorm/query-builder/QueryPartialEntity';
import { found } from '../common/ownership';

/** DTO instances carry every declared property; only the ones actually given may be written. */
export const defined = <T extends object>(values: T) =>
  Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined)) as Partial<T>;

export const values = <T extends ObjectLiteral>(input: object) => defined(input) as QueryDeepPartialEntity<T>;

/** Inserts and reads the row back, so database defaults appear in the response. */
export async function insertRow<T extends ObjectLiteral>(repo: Repository<T>, input: object): Promise<T> {
  const result = await repo.insert(values<T>(input));
  return repo.findOneByOrFail(result.identifiers[0] as FindOptionsWhere<T>);
}

/** Inserts unless a row with the same unique key exists, in one statement. */
export async function insertIfMissing<T extends ObjectLiteral>(repo: Repository<T>, input: object): Promise<void> {
  await repo.createQueryBuilder().insert().values(values<T>(input)).orIgnore().updateEntity(false).execute();
}

/**
 * INSERT ... ON CONFLICT DO UPDATE. Only the given columns are overwritten;
 * a client-supplied id is used for new rows and never replaces an existing one.
 */
export async function upsertRow<T extends ObjectLiteral>(repo: Repository<T>, input: object, key: string[]): Promise<void> {
  const row = values<T>(input);
  const overwrite = Object.keys(row).filter((column) => column !== 'id' && !key.includes(column));
  const updatedAt = repo.metadata.updateDateColumn?.propertyName;
  if (updatedAt && !overwrite.includes(updatedAt)) overwrite.push(updatedAt);
  const query = repo.createQueryBuilder().insert().values(row);
  await (overwrite.length ? query.orUpdate(overwrite, key) : query.orIgnore()).updateEntity(false).execute();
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
    const { affected } = await repo.update(where, set);
    found(affected || null, what);
  }
  return found(await repo.findOneBy(where), what);
}

export async function deleteRow<T extends ObjectLiteral>(repo: Repository<T>, where: FindOptionsWhere<T>, what: string) {
  const { affected } = await repo.delete(where);
  found(affected || null, what);
}
