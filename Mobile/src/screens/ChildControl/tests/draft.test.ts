import { toDraft, toggled, toRule } from '../logic/draft';

const rule = { id: 'r', appIdentifier: 'a', appName: 'A', blocked: true, dailyMinutes: null, dayOverrides: null, blockWindows: null };

describe('parent rule draft', () => {
  it('starts a new rule with a daily budget', () => {
    expect(toRule('a', toDraft(null))).toMatchObject({ appIdentifier: 'a', blocked: false, dailyMinutes: 60 });
  });

  it('refuses a draft that restricts nothing', () => {
    const draft = toDraft(rule);
    expect(toRule('a', { blocked: false, form: { ...draft.form, limited: false, scheduled: false } })).toBeNull();
  });

  it('blocks and unblocks without losing the budget', () => {
    expect(toggled('a', null)).toMatchObject({ blocked: true, dailyMinutes: null });
    expect(toggled('a', rule)).toBeNull();
    expect(toggled('a', { ...rule, dailyMinutes: 30 })).toMatchObject({ blocked: false, dailyMinutes: 30 });
  });
});
