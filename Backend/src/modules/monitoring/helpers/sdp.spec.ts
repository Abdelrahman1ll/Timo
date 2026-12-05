import { receivesOnly } from './sdp';

const sdp = (...sections: string[]) => ['v=0', 'a=group:BUNDLE 0', ...sections, ''].join('\r\n');

describe('receivesOnly', () => {
  it('accepts a description that only receives', () => {
    expect(receivesOnly(sdp('m=video 9 RTP 96', 'a=recvonly', 'm=audio 9 RTP 111', 'a=inactive'))).toBe(true);
  });

  it.each([
    ['sends sound back', sdp('m=video 9 RTP 96', 'a=recvonly', 'm=audio 9 RTP 111', 'a=sendrecv')],
    ['only sends', sdp('m=audio 9 RTP 111', 'a=sendonly')],
    ['says nothing about direction', sdp('m=audio 9 RTP 111')],
    ['opens a data channel', sdp('m=application 9 UDP webrtc-datachannel', 'a=recvonly')],
    ['has no media', sdp()],
  ])('refuses one that %s', (_, text) => {
    expect(receivesOnly(text)).toBe(false);
  });
});
