import { Test } from '@nestjs/testing';
import { user } from '../../../test/support/mocks';
import { FocusController } from './focus.controller';
import { FocusService } from './focus.service';

describe('FocusController', () => {
  const service = { list: jest.fn(async () => 'ok'), remove: jest.fn(async () => 'ok'), save: jest.fn(async () => 'ok'), stats: jest.fn(async () => 'ok') };
  let controller: FocusController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const builder = Test.createTestingModule({
      controllers: [FocusController],
      providers: [{ provide: FocusService, useValue: service }],
    });
    controller = (await builder.compile()).get(FocusController);
  });

  it('lists sessions in a range', async () => {
    await controller.list(user, { from: 'a', to: 'b' });
    expect(service.list).toHaveBeenCalledWith('u1', 'a', 'b');
  });

  it('reports statistics for a day', async () => {
    await controller.stats(user, { date: 'a' });
    expect(service.stats).toHaveBeenCalledWith('u1', 'a');
  });

  it('saves a session', async () => {
    await controller.save(user, 'c1', {} as never);
    expect(service.save).toHaveBeenCalledWith(user, 'c1', {});
  });

  it('removes a session', async () => {
    await controller.remove(user, 'c1');
    expect(service.remove).toHaveBeenCalledWith('u1', 'c1');
  });
});
