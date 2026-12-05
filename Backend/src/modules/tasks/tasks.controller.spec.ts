import type { Type } from '@nestjs/common';
import { Test, type TestingModule } from '@nestjs/testing';
import { user } from '../../../test/support/mocks';
import { TasksController, TaskCategoriesController } from './tasks.controller';
import { TasksService } from './tasks.service';

describe('tasks controllers', () => {
  const service = { agenda: jest.fn(async () => ['ok']), calendar: jest.fn(async () => ['ok']), categories: jest.fn(async () => ['ok']), create: jest.fn(async () => ['ok']), createCategory: jest.fn(async () => ['ok']), get: jest.fn(async () => ['ok']), list: jest.fn(async () => ['ok']), postpone: jest.fn(async () => ['ok']), remove: jest.fn(async () => ['ok']), removeCategory: jest.fn(async () => ['ok']), setCompleted: jest.fn(async () => ['ok']), update: jest.fn(async () => ['ok']), updateCategory: jest.fn(async () => ['ok']) };
  let module: TestingModule;
  const get = <T>(controller: Type<T>) => module.get(controller);

  beforeEach(async () => {
    jest.clearAllMocks();
    module = await Test.createTestingModule({
      controllers: [TasksController, TaskCategoriesController],
      providers: [{ provide: TasksService, useValue: service }],
    }).compile();
  });

  it('lists tasks', async () => {
    await get(TasksController).list(user, {});
    expect(service.list).toHaveBeenCalledWith('u1', {});
  });

  it('serves the agenda', async () => {
    await get(TasksController).agenda(user, { date: 'a' });
    expect(service.agenda).toHaveBeenCalledWith('u1', 'a');
  });

  it('serves the calendar', async () => {
    await get(TasksController).calendar(user, { from: 'a', to: 'b' });
    expect(service.calendar).toHaveBeenCalledWith('u1', 'a', 'b');
  });

  it('reads a task', async () => {
    await get(TasksController).get(user, 't1');
    expect(service.get).toHaveBeenCalledWith('u1', 't1');
  });

  it('creates a task', async () => {
    await get(TasksController).create(user, {} as never);
    expect(service.create).toHaveBeenCalledWith(user, {});
  });

  it('updates a task', async () => {
    await get(TasksController).update(user, 't1', {});
    expect(service.update).toHaveBeenCalledWith(user, 't1', {});
  });

  it('removes a task', async () => {
    await get(TasksController).remove(user, 't1');
    expect(service.remove).toHaveBeenCalledWith(user, 't1');
  });

  it('completes an occurrence', async () => {
    await get(TasksController).complete(user, 't1', { date: 'a' });
    expect(service.setCompleted).toHaveBeenCalledWith(user, 't1', true, 'a');
  });

  it('reopens an occurrence', async () => {
    await get(TasksController).reopen(user, 't1', { date: 'a' });
    expect(service.setCompleted).toHaveBeenCalledWith(user, 't1', false, 'a');
  });

  it('postpones a task', async () => {
    await get(TasksController).postpone(user, 't1', { date: 'a' });
    expect(service.postpone).toHaveBeenCalledWith(user, 't1', { date: 'a' });
  });

  it('lists categories', async () => {
    await get(TaskCategoriesController).list(user);
    expect(service.categories).toHaveBeenCalledWith('u1');
  });

  it('creates a category', async () => {
    await get(TaskCategoriesController).create(user, {} as never);
    expect(service.createCategory).toHaveBeenCalledWith(user, {});
  });

  it('updates a category', async () => {
    await get(TaskCategoriesController).update(user, 'c1', {});
    expect(service.updateCategory).toHaveBeenCalledWith(user, 'c1', {});
  });

  it('removes a category', async () => {
    await get(TaskCategoriesController).remove(user, 'c1');
    expect(service.removeCategory).toHaveBeenCalledWith(user, 'c1');
  });
});
