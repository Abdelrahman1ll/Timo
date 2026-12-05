import { iceServers } from './ice-servers';

describe('iceServers', () => {
  it('falls back to a public STUN server', () => {
    expect(iceServers('')).toEqual([{ urls: 'stun:stun.l.google.com:19302' }]);
  });

  it('takes a configured TURN server', () => {
    const turn = [{ urls: 'turn:turn.example.com', username: 'u', credential: 'c' }];
    expect(iceServers(JSON.stringify(turn))).toEqual(turn);
  });

  it.each(['nonsense', '{}', '[{"username":"u"}]'])('refuses %s', (text) => {
    expect(() => iceServers(text)).toThrow('LIVE_ICE_SERVERS');
  });
});
