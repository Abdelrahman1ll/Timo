import { jest } from '@jest/globals';
import { KeepAwake } from './keep-awake';

describe('KeepAwake', () => {
  const awake = (url: string) => new KeepAwake({ get: () => url } as never);
  const fetched = jest.spyOn(globalThis, 'fetch');
  beforeEach(() => fetched.mockReset());
  afterAll(() => fetched.mockRestore());

  it('requests its own health page, and nothing where no address is set', async () => {
    fetched.mockResolvedValue(new Response());
    await awake('').ping();
    expect(fetched).not.toHaveBeenCalled();
    await awake('https://timo.example').ping();
    expect(fetched).toHaveBeenCalledWith('https://timo.example/api/v1/health', expect.anything());
  });

  it('carries on when the request fails', async () => {
    fetched.mockRejectedValue(new Error('down'));
    await expect(awake('https://timo.example').ping()).resolves.toBeUndefined();
  });
});
