import { build } from '../../../test/support/mocks';
import { UserSettings } from './entities/user-settings.entity';
import { SettingsService } from './settings.service';

describe('SettingsService', () => {
  it('returns stored settings without writing', async () => {
    const { subject, repo } = await build(SettingsService, [UserSettings]);
    repo(UserSettings).findOneBy.mockResolvedValue({ userId: 'u1' });
    await subject.get('u1');
    expect(repo(UserSettings).createQueryBuilder).not.toHaveBeenCalled();
  });

  it('creates the defaults on first use', async () => {
    const { subject, repo } = await build(SettingsService, [UserSettings]);
    await subject.get('u1');
    expect(repo(UserSettings).insert).toHaveBeenCalledWith({ userId: 'u1' });
  });

  it('writes only the settings that were sent', async () => {
    const { subject, repo } = await build(SettingsService, [UserSettings]);
    await subject.update('u1', { theme: 'dark', language: undefined });
    expect(repo(UserSettings).update).toHaveBeenCalledWith({ userId: 'u1' }, { theme: 'dark' });
    expect(repo(UserSettings).insert).not.toHaveBeenCalled();
  });
});
