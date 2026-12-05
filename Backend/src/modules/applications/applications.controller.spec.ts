import type { Type } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { user } from '../../../test/support/mocks';
import { ApplicationsController, AppGroupsController } from './applications.controller';
import { ApplicationsService } from './applications.service';

describe('applications controllers', () => {
  const service = { createGroup: jest.fn(async () => ['ok']), groups: jest.fn(async () => ['ok']), list: jest.fn(async () => ['ok']), remove: jest.fn(async () => ['ok']), removeGroup: jest.fn(async () => ['ok']), update: jest.fn(async () => ['ok']), updateGroup: jest.fn(async () => ['ok']), upsert: jest.fn(async () => ['ok']) };
  let module: TestingModule;
  const get = <T>(controller: Type<T>) => module.get(controller);

  beforeEach(async () => {
    jest.clearAllMocks();
    module = await Test.createTestingModule({
      controllers: [ApplicationsController, AppGroupsController],
      providers: [{ provide: ApplicationsService, useValue: service }],
    }).compile();
  });

  it('lists applications', async () => {
    await get(ApplicationsController).list(user);
    expect(service.list).toHaveBeenCalledWith('u1');
  });

  it('saves one application', async () => {
    await get(ApplicationsController).upsert(user, {} as never);
    expect(service.upsert).toHaveBeenCalledWith(user, [{}]);
  });

  it('saves many applications', async () => {
    await get(ApplicationsController).bulk(user, { items: [] });
    expect(service.upsert).toHaveBeenCalledWith(user, []);
  });

  it('updates an application', async () => {
    await get(ApplicationsController).update(user, 'a1', {});
    expect(service.update).toHaveBeenCalledWith(user, 'a1', {});
  });

  it('removes an application', async () => {
    await get(ApplicationsController).remove(user, 'a1');
    expect(service.remove).toHaveBeenCalledWith(user, 'a1');
  });

  it('lists groups', async () => {
    await get(AppGroupsController).list(user);
    expect(service.groups).toHaveBeenCalledWith('u1');
  });

  it('creates a group', async () => {
    await get(AppGroupsController).create(user, {} as never);
    expect(service.createGroup).toHaveBeenCalledWith(user, {});
  });

  it('updates a group', async () => {
    await get(AppGroupsController).update(user, 'g1', {});
    expect(service.updateGroup).toHaveBeenCalledWith(user, 'g1', {});
  });

  it('removes a group', async () => {
    await get(AppGroupsController).remove(user, 'g1');
    expect(service.removeGroup).toHaveBeenCalledWith(user, 'g1');
  });
});
