import { Test } from '@nestjs/testing';
import { SessionVerifier } from '../../auth/helpers/session-verifier.service';
import { RealtimeGateway } from './realtime.gateway';

const socket = (sessionId: string, deviceId: string) => ({
  data: { user: { id: 'u1', sessionId, deviceId } },
  emit: jest.fn(),
  disconnect: jest.fn(),
});

describe('RealtimeGateway', () => {
  const sessions = { verify: jest.fn(), live: jest.fn(async () => new Set(['s1', 's2'])) };
  const setup = async (sockets: ReturnType<typeof socket>[] = []) => {
    const module = await Test.createTestingModule({
      providers: [RealtimeGateway, { provide: SessionVerifier, useValue: sessions }],
    }).compile();
    const gateway = module.get(RealtimeGateway);
    const server = { use: jest.fn(), in: jest.fn(() => ({ fetchSockets: async () => sockets })) };
    Object.assign(gateway, { server });
    return { gateway, server };
  };

  const handshake = async (token: string) => {
    const { gateway, server } = await setup();
    gateway.afterInit(server as never);
    const client = { handshake: { auth: { token } }, data: {} as { user?: unknown }, join: jest.fn() };
    const error = await new Promise((resolve) => server.use.mock.calls[0][0](client, resolve));
    return { client, error };
  };

  it('admits a valid token to its user room and refuses others', async () => {
    sessions.verify.mockResolvedValueOnce({ id: 'u1', sessionId: 's1', deviceId: 'd1' });
    const good = await handshake('good');
    expect(good.error).toBeUndefined();
    expect(good.client.join).toHaveBeenCalledWith('user:u1');
    sessions.verify.mockRejectedValueOnce(new Error('bad'));
    const bad = await handshake('bad');
    expect(bad.error).toEqual(new Error('Unauthorized'));
    expect(bad.client.join).not.toHaveBeenCalled();
  });

  it('counts a device as online only with a live session', async () => {
    const { gateway } = await setup([socket('s1', 'd1'), socket('s3', 'd3')]);
    await expect(gateway.connected('u1', 'd1')).resolves.toBe(true);
    await expect(gateway.connected('u1', 'd3')).resolves.toBe(false);
    await expect(gateway.connected('u1', 'd9')).resolves.toBe(false);
  });

  it('skips the device that caused the change and drops ended sessions', async () => {
    const origin = socket('s1', 'd1');
    const other = socket('s2', 'd2');
    const ended = socket('s3', 'd3');
    const { gateway } = await setup([origin, other, ended]);
    await gateway.send('u1', { data: { type: 'SYNC', version: '2' } }, 'd1');
    expect(origin.emit).not.toHaveBeenCalled();
    expect(other.emit).toHaveBeenCalledWith('message', { data: { type: 'SYNC', version: '2' } });
    expect(ended.emit).not.toHaveBeenCalled();
    expect(ended.disconnect).toHaveBeenCalledWith(true);
  });
});
