import { Test } from '@nestjs/testing';
import { user } from '../../../test/support/mocks';
import { RoutinesController } from './routines.controller';
import { RoutinesService } from './routines.service';

describe('RoutinesController', () => {
  const service = { addItem: jest.fn(async () => 'ok'), create: jest.fn(async () => 'ok'), list: jest.fn(async () => 'ok'), remove: jest.fn(async () => 'ok'), removeItem: jest.fn(async () => 'ok'), setCompleted: jest.fn(async () => 'ok'), update: jest.fn(async () => 'ok'), updateItem: jest.fn(async () => 'ok') };
  let controller: RoutinesController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const builder = Test.createTestingModule({
      controllers: [RoutinesController],
      providers: [{ provide: RoutinesService, useValue: service }],
    });
    controller = (await builder.compile()).get(RoutinesController);
  });

  it('lists routines', async () => {
    await controller.list(user, { date: 'a' });
    expect(service.list).toHaveBeenCalledWith('u1', 'a');
  });

  it('creates a routine', async () => {
    await controller.create(user, {} as never);
    expect(service.create).toHaveBeenCalledWith(user, {});
  });

  it('updates a routine', async () => {
    await controller.update(user, 'r1', {});
    expect(service.update).toHaveBeenCalledWith(user, 'r1', {});
  });

  it('removes a routine', async () => {
    await controller.remove(user, 'r1');
    expect(service.remove).toHaveBeenCalledWith(user, 'r1');
  });

  it('adds an item', async () => {
    await controller.addItem(user, 'r1', {} as never);
    expect(service.addItem).toHaveBeenCalledWith(user, 'r1', {});
  });

  it('updates an item', async () => {
    await controller.updateItem(user, 'i1', {});
    expect(service.updateItem).toHaveBeenCalledWith(user, 'i1', {});
  });

  it('removes an item', async () => {
    await controller.removeItem(user, 'i1');
    expect(service.removeItem).toHaveBeenCalledWith(user, 'i1');
  });

  it('completes an item for a day', async () => {
    await controller.complete(user, 'i1', 'a');
    expect(service.setCompleted).toHaveBeenCalledWith(user, 'i1', 'a', true);
  });

  it('reopens an item for a day', async () => {
    await controller.uncomplete(user, 'i1', 'a');
    expect(service.setCompleted).toHaveBeenCalledWith(user, 'i1', 'a', false);
  });
});
