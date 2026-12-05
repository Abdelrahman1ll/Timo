import { view, type LiveSession } from './live-session';

describe('view', () => {
  it('never shows who is on which device, or the signals', () => {
    const shown = view({ id: 's', parentDeviceId: 'p', childDeviceId: 'c', signals: [], seen: {} } as unknown as LiveSession);
    expect(Object.keys(shown)).not.toEqual(expect.arrayContaining(['parentDeviceId']));
    expect(shown).not.toHaveProperty('signals');
  });
});
