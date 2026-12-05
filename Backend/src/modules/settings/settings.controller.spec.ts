import { Test } from '@nestjs/testing';
import { user } from '../../../test/support/mocks';
import { SyncService } from '../sync/sync.service';
import { SettingsController } from './settings.controller';
import { SettingsService } from './settings.service';

describe('SettingsController', () => {
  const settings = { get: jest.fn(async () => ({})), update: jest.fn(async () => ({ theme: 'dark' })) };
  const sync = { bump: jest.fn() };
  let controller: SettingsController;

  beforeEach(async () => {
    jest.clearAllMocks();
    const module = await Test.createTestingModule({
      controllers: [SettingsController],
      providers: [
        { provide: SettingsService, useValue: settings },
        { provide: SyncService, useValue: sync },
      ],
    }).compile();
    controller = module.get(SettingsController);
  });

  it('reads the caller settings', async () => {
    await controller.get(user);
    expect(settings.get).toHaveBeenCalledWith('u1');
  });

  it('tells the other devices after a change', async () => {
    await expect(controller.update(user, { theme: 'dark' })).resolves.toEqual({ theme: 'dark' });
    expect(sync.bump).toHaveBeenCalledWith('u1', 'd1');
  });
});
