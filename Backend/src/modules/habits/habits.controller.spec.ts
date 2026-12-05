import { Test } from '@nestjs/testing';
import { user } from '../../../test/support/mocks';
import { HabitsController } from './habits.controller';
import { HabitsService } from './habits.service';

describe('HabitsController', () => {
  const service = { create: jest.fn(async () => 'ok'), list: jest.fn(async () => 'ok'), record: jest.fn(async () => 'ok'), remove: jest.fn(async () => 'ok'), stats: jest.fn(async () => 'ok'), update: jest.fn(async () => 'ok') };
  let controller: HabitsController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const builder = Test.createTestingModule({
      controllers: [HabitsController],
      providers: [{ provide: HabitsService, useValue: service }],
    });
    controller = (await builder.compile()).get(HabitsController);
  });

  it('lists habits for a day', async () => {
    await controller.list(user, { date: 'a' });
    expect(service.list).toHaveBeenCalledWith('u1', 'a');
  });

  it('creates a habit', async () => {
    await controller.create(user, {} as never);
    expect(service.create).toHaveBeenCalledWith(user, {});
  });

  it('updates a habit', async () => {
    await controller.update(user, 'h1', {});
    expect(service.update).toHaveBeenCalledWith(user, 'h1', {});
  });

  it('removes a habit', async () => {
    await controller.remove(user, 'h1');
    expect(service.remove).toHaveBeenCalledWith(user, 'h1');
  });

  it('records a day', async () => {
    await controller.record(user, 'h1', 'a', { count: 2 });
    expect(service.record).toHaveBeenCalledWith(user, 'h1', 'a', 2);
  });

  it('reports statistics', async () => {
    await controller.stats(user, 'h1', { date: 'a' });
    expect(service.stats).toHaveBeenCalledWith('u1', 'h1', 'a');
  });
});
