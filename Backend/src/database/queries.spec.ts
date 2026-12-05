import { QueryFailedError, type ObjectLiteral, type Repository } from 'typeorm';
import { mockRepository } from '../../test/support/mocks';
import { insertIfMissing, upsertRow } from './queries';

const failure = (code: string) => new QueryFailedError('insert', [], Object.assign(new Error(), { code }));
const setup = (updatedAt?: string) => {
  const repo = mockRepository();
  repo.metadata = { updateDateColumn: updatedAt ? { propertyName: updatedAt } : undefined } as never;
  return { repo, rows: repo as unknown as Repository<ObjectLiteral> };
};
const row = { id: 'client-id', userId: 'u1', name: 'n' };

describe('insertIfMissing', () => {
  it('ignores a row that already exists and nothing else', async () => {
    const { repo, rows } = setup();
    repo.insert.mockRejectedValueOnce(failure('ER_DUP_ENTRY'));
    await expect(insertIfMissing(rows, row)).resolves.toBeUndefined();
    repo.insert.mockRejectedValueOnce(failure('ER_NO_REFERENCED_ROW_2'));
    await expect(insertIfMissing(rows, row)).rejects.toThrow(QueryFailedError);
  });
});

describe('upsertRow', () => {
  it('overwrites the row with the same key and keeps its id', async () => {
    const { repo, rows } = setup('updatedAt');
    await upsertRow(rows, row, ['userId']);
    expect(repo.update).toHaveBeenCalledWith({ userId: 'u1' }, { name: 'n', updatedAt: expect.any(Function) });
    expect(repo.insert).not.toHaveBeenCalled();
  });

  it('inserts a new row with the client id', async () => {
    const { repo, rows } = setup();
    repo.update.mockResolvedValueOnce({ affected: 0 });
    await upsertRow(rows, row, ['userId']);
    expect(repo.insert).toHaveBeenCalledWith(row);
  });

  it('overwrites a row another request inserted in the meantime', async () => {
    const { repo, rows } = setup();
    repo.update.mockResolvedValueOnce({ affected: 0 });
    repo.insert.mockRejectedValueOnce(failure('ER_DUP_ENTRY'));
    await upsertRow(rows, row, ['userId']);
    expect(repo.update).toHaveBeenCalledTimes(2);
  });

  it('fails, touching no other row, when a different unique value is taken', async () => {
    const { repo, rows } = setup();
    repo.update.mockResolvedValue({ affected: 0 });
    repo.insert.mockRejectedValueOnce(failure('ER_DUP_ENTRY'));
    await expect(upsertRow(rows, row, ['userId'])).rejects.toThrow(QueryFailedError);
    expect(repo.update.mock.calls.every(([where]) => JSON.stringify(where) === '{"userId":"u1"}')).toBe(true);
  });
});
