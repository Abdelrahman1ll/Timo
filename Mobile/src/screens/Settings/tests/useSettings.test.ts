import { act } from '@testing-library/react-native';
import { queued, renderLogic, signedInStore } from '../../../shared/testing/app';
import { NUMBERS, useSettings } from '../logic/useSettings';
import { defaultSettings } from '../../../shared/store/data';

describe('useSettings', () => {
  it('keeps defaults inside the allowed bounds', () => {
    for (const [key, , min, max] of [...NUMBERS.focus, ...NUMBERS.notifications]) {
      expect(defaultSettings[key]).toBeGreaterThanOrEqual(min);
      expect(defaultSettings[key]).toBeLessThanOrEqual(max);
    }
  });

  it('changes a setting at once and queues it', async () => {
    const store = signedInStore();
    const { result } = await renderLogic(useSettings, store);
    await act(async () => result.current.update({ theme: 'dark' }));
    await act(async () => result.current.toggleAllowed('com.example'));
    expect(result.current.settings).toMatchObject({ theme: 'dark', focusAllowedApps: ['com.example'] });
    expect(queued(store)).toHaveLength(2);
  });
});
