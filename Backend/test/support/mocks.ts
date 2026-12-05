import type { Provider, Type } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getDataSourceToken, getRepositoryToken } from '@nestjs/typeorm';

export const user = { id: 'u1', sessionId: 's1', deviceId: 'd1' };

/** A query builder whose every step chains and whose result is `result`. */
export function queryBuilder(result: { many?: unknown[]; raw?: unknown[]; affected?: number } = {}) {
  const builder: any = {};
  const chain = ['select', 'where', 'andWhere', 'leftJoin', 'leftJoinAndSelect', 'innerJoin', 'innerJoinAndSelect',
    'orderBy', 'addOrderBy', 'insert', 'values', 'orIgnore', 'orUpdate', 'updateEntity', 'update', 'set'];
  for (const step of chain) builder[step] = jest.fn(() => builder);
  builder.getMany = jest.fn(async () => result.many ?? []);
  builder.getRawMany = jest.fn(async () => result.raw ?? []);
  builder.execute = jest.fn(async () => ({ affected: result.affected ?? 1 }));
  return builder;
}

export function mockRepository() {
  const builder = queryBuilder();
  return {
    builder,
    metadata: { updateDateColumn: undefined },
    find: jest.fn(async (..._: any[]): Promise<any> => []),
    findBy: jest.fn(async (..._: any[]): Promise<any> => []),
    findOne: jest.fn(async (..._: any[]): Promise<any> => null),
    findOneBy: jest.fn(async (..._: any[]): Promise<any> => null),
    findOneByOrFail: jest.fn(async (..._: any[]): Promise<any> => ({ id: 'new' })),
    existsBy: jest.fn(async (..._: any[]) => true),
    countBy: jest.fn(async (..._: any[]) => 0),
    insert: jest.fn(async (..._: any[]) => ({ identifiers: [{ id: 'new' }] })),
    update: jest.fn(async (..._: any[]) => ({ affected: 1 })),
    delete: jest.fn(async (..._: any[]) => ({ affected: 1 })),
    query: jest.fn(async (..._: any[]): Promise<any> => []),
    createQueryBuilder: jest.fn(() => builder),
  };
}

export type MockRepository = ReturnType<typeof mockRepository>;

/** Builds one provider with a mocked repository per entity; transactions use the same mocks. */
export async function build<T>(subject: Type<T>, entities: Function[], providers: Provider[] = []) {
  const repositories = new Map<Function, MockRepository>(entities.map((entity) => [entity, mockRepository()]));
  const dataSource = {
    query: jest.fn(async (..._: any[]): Promise<any> => []),
    transaction: jest.fn(async (work: (manager: unknown) => unknown) =>
      work({ getRepository: (entity: Function) => repositories.get(entity) }),
    ),
  };
  const module = await Test.createTestingModule({
    providers: [
      subject,
      ...entities.map((entity) => ({ provide: getRepositoryToken(entity as Type), useValue: repositories.get(entity) })),
      { provide: getDataSourceToken(), useValue: dataSource },
      ...providers,
    ],
  }).compile();
  return { subject: module.get(subject), repo: (entity: Function) => repositories.get(entity)!, dataSource };
}

export const stub = <T>(provide: Type<T>, value: Record<string, unknown>): Provider => ({ provide, useValue: value });
