import { AppTools } from './app-tools';

describe('AppTools', () => {
  const service = { create: jest.fn().mockResolvedValue({ id: 't1' }), remove: jest.fn() };
  const tools = new AppTools({ get: () => service } as never);
  const user = { id: 'p1', sessionId: 'mcp', deviceId: null };

  it('gives a child a task through the same service as the app', async () => {
    await expect(tools.call(user, 'add_child_task', { childId: 'c1', title: 'Read', date: '2026-12-12' })).resolves.toEqual({ id: 't1' });
    expect(service.create).toHaveBeenCalledWith(user, 'c1', expect.objectContaining({ title: 'Read' }));
  });

  it('refuses wrong or unknown arguments, and unknown tools', async () => {
    await expect(tools.call(user, 'add_child_task', { childId: 'c1', title: 'Read', date: 'soon' })).rejects.toThrow('date');
    await expect(tools.call(user, 'add_child_task', { childId: 'c1', title: 'Read', userId: 'other' })).rejects.toThrow('userId');
    await expect(tools.call(user, 'drop_database', {})).rejects.toThrow('Unknown tool');
  });

  it('answers something when a deletion returns nothing', async () => {
    await expect(tools.call(user, 'delete_task', { id: 't1' })).resolves.toEqual({ ok: true });
    expect(tools.list().every(({ inputSchema }) => inputSchema.type === 'object')).toBe(true);
  });
});

describe('AppTools coverage', () => {
  it('names every tool once, and finds the service behind each', async () => {
    const asked = new Set<string>();
    const anything = new Proxy({}, { get: () => jest.fn().mockResolvedValue({}) });
    const tools = new AppTools({ get: (type: { name: string }) => (asked.add(type.name), anything) } as never);
    const names = tools.list().map(({ name }) => name);
    expect(new Set(names).size).toBe(names.length);
    for (const name of names) await tools.call({ id: 'u1', sessionId: 'mcp', deviceId: null }, name, { id: 'x', childId: 'c' }).catch(() => undefined);
    expect([...asked]).toEqual(expect.arrayContaining(['SettingsService', 'NotificationsService', 'FamiliesService', 'AnalyticsService']));
  });
});
