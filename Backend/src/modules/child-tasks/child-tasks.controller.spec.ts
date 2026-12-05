import { Test } from '@nestjs/testing';
import { user } from '../../../test/support/mocks';
import { ROLES } from '../../common/auth';
import { ChildTasksController } from './child-tasks.controller';
import { ChildTasksService } from './child-tasks.service';

describe('ChildTasksController', () => {
  const service = { overview: jest.fn(), create: jest.fn(), update: jest.fn(), remove: jest.fn() };
  let controller: ChildTasksController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const builder = Test.createTestingModule({
      controllers: [ChildTasksController],
      providers: [{ provide: ChildTasksService, useValue: service }],
    });
    controller = (await builder.compile()).get(ChildTasksController);
  });

  it('is for parents only', () => {
    expect(Reflect.getMetadata(ROLES, ChildTasksController)).toEqual(['PARENT']);
  });

  it('acts as the caller', async () => {
    const dto = { title: 'x', date: '2026-12-05' };
    await controller.overview(user, 'c1');
    await controller.create(user, 'c1', dto);
    await controller.update(user, 'c1', 't1', {});
    await controller.remove(user, 'c1', 't1');
    expect(service.overview).toHaveBeenCalledWith('u1', 'c1');
    expect(service.create).toHaveBeenCalledWith(user, 'c1', dto);
    expect(service.update).toHaveBeenCalledWith(user, 'c1', 't1', {});
    expect(service.remove).toHaveBeenCalledWith(user, 'c1', 't1');
  });
});
