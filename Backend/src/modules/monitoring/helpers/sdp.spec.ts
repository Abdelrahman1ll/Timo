import { cameraAnswer, childOffer, receivesOnly } from './sdp';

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

describe('cameraAnswer', () => {
  it('allows microphone audio back while receiving camera video', () => {
    expect(cameraAnswer(sdp('m=audio 9 RTP 111', 'a=sendrecv', 'm=video 9 RTP 96', 'a=recvonly'))).toBe(true);
  });

  it.each([
    ['parent video', sdp('m=audio 9 RTP 111', 'a=sendrecv', 'm=video 9 RTP 96', 'a=sendrecv')],
    ['no audio back', sdp('m=audio 9 RTP 111', 'a=recvonly', 'm=video 9 RTP 96', 'a=recvonly')],
    ['an extra media section', sdp('m=audio 9 RTP 111', 'a=sendrecv', 'm=video 9 RTP 96', 'a=recvonly', 'm=application 9 UDP data')],
  ])('refuses an answer that includes %s', (_, text) => {
    expect(cameraAnswer(text)).toBe(false);
  });

  it('refuses disabled media and conflicting direction attributes', () => {
    expect(cameraAnswer(sdp('m=audio 0 RTP 111', 'a=sendrecv', 'm=video 9 RTP 96', 'a=recvonly'))).toBe(false);
    expect(cameraAnswer(sdp('m=audio 9 RTP 111', 'a=sendrecv', 'a=recvonly', 'm=video 9 RTP 96', 'a=recvonly'))).toBe(false);
  });
});

describe('childOffer', () => {
  it('requires camera audio to be bidirectional and video to be child-only', () => {
    expect(childOffer('CAMERA', sdp('m=audio 9 RTP 111', 'a=sendrecv', 'm=video 9 RTP 96', 'a=sendonly'))).toBe(true);
    expect(childOffer('CAMERA', sdp('m=audio 9 RTP 111', 'a=sendonly', 'm=video 9 RTP 96', 'a=sendonly'))).toBe(false);
  });

  it('allows a single outgoing video or audio track for the other modes', () => {
    expect(childOffer('SCREEN', sdp('m=video 9 RTP 96', 'a=sendonly'))).toBe(true);
    expect(childOffer('MICROPHONE', sdp('m=audio 9 RTP 111', 'a=sendonly'))).toBe(true);
  });
});

describe('the control channel of a screen share', () => {
  const data = 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n';

  it('rides along with screen sharing only', () => {
    expect(childOffer('SCREEN', `m=video 9 RTP/SAVPF 96\r\na=sendonly\r\n${data}`)).toBe(true);
    expect(receivesOnly(`m=video 9 RTP/SAVPF 96\r\na=recvonly\r\n${data}`)).toBe(true);
    expect(childOffer('MICROPHONE', `m=audio 9 RTP/SAVPF 111\r\na=sendonly\r\n${data}`)).toBe(false);
  });
});
