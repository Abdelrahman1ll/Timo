import { createHmac } from 'node:crypto';
import { iceServers } from './ice-servers';

describe('iceServers', () => {
  it('falls back to a public STUN server', () => {
    expect(iceServers('', '', '', 'session-1')).toEqual([{ urls: 'stun:stun.l.google.com:19302' }]);
  });

  it('generates expiring coturn credentials from the server-only shared secret', () => {
    const secret = 's'.repeat(32);
    const username = `${Math.floor(1_800_000_000_000 / 1000) + 3600}:session-1`;
    const result = iceServers(
      '',
      'turn:turn.example.com:3478?transport=udp,turn:turn.example.com:3478?transport=tcp,turns:turn.example.com:5349?transport=tcp',
      secret,
      'session-1',
      1_800_000_000_000,
      3600,
    );
    const expected = createHmac('sha1', secret).update(username).digest('base64');
    expect(result).toEqual([
      { urls: 'stun:stun.l.google.com:19302' },
      {
        urls: [
          'turn:turn.example.com:3478?transport=udp',
          'turn:turn.example.com:3478?transport=tcp',
          'turns:turn.example.com:5349?transport=tcp',
        ],
        username,
        credential: expected,
      },
    ]);
  });

  it('does not send permanent credentials through the legacy ICE setting', () => {
    expect(() => iceServers(JSON.stringify([{ urls: 'turn:turn.example.com', username: 'u', credential: 'c' }]), '', '', 's1')).toThrow(
      'LIVE_ICE_SERVERS',
    );
  });

  it.each(['nonsense', '{}', '[{"username":"u"}]'])('refuses %s', (text) => {
    expect(() => iceServers(text, '', '', 'session-1')).toThrow('LIVE_ICE_SERVERS');
  });

  it('requires a secret and safe URL for configured TURN', () => {
    expect(() => iceServers('', 'turn:turn.example.com', '', 'session-1')).toThrow('TURN_SHARED_SECRET');
    expect(() => iceServers('', 'turn:user:password@example.com', 's'.repeat(32), 'session-1')).toThrow('TURN_URLS');
  });
});
