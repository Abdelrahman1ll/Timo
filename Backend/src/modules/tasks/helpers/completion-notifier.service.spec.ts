import { build, stub } from '../../../../test/support/mocks';
import { FamiliesService } from '../../families/families.service';
import { Notification } from '../../notifications/entities/notification.entity';
import { NotificationsService } from '../../notifications/notifications.service';
import { SettingsService } from '../../settings/settings.service';
import { CompletionNotifier } from './completion-notifier.service';
import { TtsService } from '../../notifications/helpers/tts.service';

describe('CompletionNotifier', () => {
  const families = { parentOf: jest.fn() };
  const notifications = { pushToUser: jest.fn() };
  const setup = () =>
    build(CompletionNotifier, [Notification], [
      stub(FamiliesService, families),
      stub(NotificationsService, notifications),
      stub(SettingsService, { get: jest.fn(async () => ({ language: 'en', timezone: 'UTC' })) }),
      stub(TtsService, { speechReference: jest.fn(async () => null) }),
    ]);

  beforeEach(() => {
    jest.clearAllMocks();
    families.parentOf.mockResolvedValue({ parentId: 'p1', childId: 'c1', childName: 'Omar' });
  });

  it('records and sends the news to the parent', async () => {
    const { subject, repo } = await setup();
    repo(Notification).existsBy.mockResolvedValue(false);
    await subject.completed('m1', { id: 't1', title: 'Homework' }, '2026-12-05');
    expect(repo(Notification).insert).toHaveBeenCalledWith(expect.objectContaining({ userId: 'p1', dedupeKey: 'family-task:t1:2026-12-05' }));
    expect(notifications.pushToUser).toHaveBeenCalledWith(
      'p1',
      expect.objectContaining({ body: 'Omar finished: Homework', data: expect.objectContaining({ type: 'FAMILY_TASK', childId: 'c1' }) }),
      { notificationId: 'new' },
    );
  });

  it('only refreshes the parent when already told today', async () => {
    const { subject } = await setup();
    await subject.completed('m1', { id: 't1', title: 'Homework' }, null);
    expect(notifications.pushToUser).toHaveBeenCalledWith('p1', { data: { type: 'FAMILY' } });
  });

  it('never fails the completion', async () => {
    const { subject } = await setup();
    families.parentOf.mockRejectedValue(new Error('down'));
    await expect(subject.completed('m1', { id: 't1', title: 'x' }, null)).resolves.toBeUndefined();
  });
});
