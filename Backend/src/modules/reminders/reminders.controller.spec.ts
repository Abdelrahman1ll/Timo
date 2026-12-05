import { Test } from '@nestjs/testing';
import { user } from '../../../test/support/mocks';
import { RemindersController } from './reminders.controller';
import { RemindersService } from './reminders.service';

describe('RemindersController', () => {
  const service = { setSnooze: jest.fn(async () => 'ok'), snooze: jest.fn(async () => 'ok'), upcoming: jest.fn(async () => 'ok') };
  let controller: RemindersController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const builder = Test.createTestingModule({
      controllers: [RemindersController],
      providers: [{ provide: RemindersService, useValue: service }],
    });
    controller = (await builder.compile()).get(RemindersController);
  });

  it('lists upcoming reminders', async () => {
    await controller.upcoming(user, { from: 'a', to: 'b' });
    expect(service.upcoming).toHaveBeenCalledWith('u1', 'a', 'b');
  });

  it('snoozes a reminder', async () => {
    await controller.snooze(user, 'r1', { minutes: 5 });
    expect(service.snooze).toHaveBeenCalledWith(user, 'r1', 5);
  });

  it('clears a snooze', async () => {
    await controller.clear(user, 'r1');
    expect(service.setSnooze).toHaveBeenCalledWith(user, 'r1', null);
  });
});
