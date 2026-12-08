import type { MediaStream, MediaStreamTrack } from 'react-native-webrtc';
import type { IceServer, LiveSignal } from '../api/types';

/** Loaded on first use, so builds without the native module still start. */
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const webrtc = () => require('react-native-webrtc') as typeof import('react-native-webrtc');

interface Options {
  iceServers: IceServer[];
  send: (signal: LiveSignal) => Promise<unknown>;
  audioDirection?: 'sendonly' | 'sendrecv';
  answerAudio?: () => Promise<MediaStream>;
  onState?: (state: string) => void;
  onTrack?: (stream: MediaStream, track: MediaStreamTrack, active: boolean) => void;
  onError: (reason?: unknown) => void;
}

/**
 * One WebRTC connection. The child sends video; camera sessions also allow microphone audio
 * in both directions. Screen sharing and microphone-only sessions remain child-to-parent.
 */
export function createLink({ iceServers, send, audioDirection, answerAudio, onState, onTrack, onError }: Options) {
  const { RTCPeerConnection, RTCIceCandidate, RTCSessionDescription } = webrtc();
  const peer = new RTCPeerConnection({ iceServers });
  // The library types its events through a shim TypeScript cannot follow.
  const events = peer as unknown as { addEventListener(type: string, listener: (event: any) => void): void };
  let outgoing: Promise<unknown> = Promise.resolve();
  let incoming: Promise<unknown> = Promise.resolve();
  let described = false;
  let closed = false;
  const unsent: LiveSignal[] = [];
  const early: NonNullable<LiveSignal['candidate']>[] = [];

  const post = (signal: LiveSignal) => {
    outgoing = outgoing.then(() => (closed ? undefined : send(signal))).catch((error) => !closed && onError(error));
    return outgoing;
  };
  events.addEventListener('icecandidate', ({ candidate }) => {
    if (!candidate) return;
    const signal: LiveSignal = { type: 'candidate', candidate: candidate.toJSON() };
    // Candidates must not overtake the description they belong to.
    if (described) void post(signal);
    else unsent.push(signal);
  });
  events.addEventListener('connectionstatechange', () => onState?.(peer.connectionState));
  events.addEventListener('track', ({ streams, track }) => {
    const stream = streams[0];
    if (!stream) return;
    const changed = () => onTrack?.(stream, track, !track.muted && track.readyState === 'live');
    track.addEventListener('mute', changed);
    track.addEventListener('unmute', changed);
    changed();
  });

  const describe = async (description: { type: string; sdp: string }) => {
    await peer.setLocalDescription(description as never);
    await post({ type: description.type as 'offer' | 'answer', sdp: description.sdp });
    described = true;
    unsent.splice(0).forEach((signal) => void post(signal));
  };

  const apply = async ({ type, sdp, candidate }: LiveSignal) => {
    if (type === 'candidate') {
      if (!peer.remoteDescription) early.push(candidate!);
      else await peer.addIceCandidate(new RTCIceCandidate(candidate as never));
      return;
    }
    await peer.setRemoteDescription(new RTCSessionDescription({ type, sdp: sdp! }));
    for (const held of early.splice(0)) await peer.addIceCandidate(new RTCIceCandidate(held as never));
    if (type !== 'offer') return;
    const audio = await answerAudio?.();
    if (audio) {
      const tracks = audio.getAudioTracks();
      const transceiver = peer.getTransceivers().find((item) => item.receiver.track?.kind === 'audio');
      if (tracks.length !== 1 || !transceiver) throw new Error('The microphone did not provide one negotiable audio track');
      transceiver.direction = 'sendrecv';
      peer.addTrack(tracks[0], audio);
    }
    for (const transceiver of peer.getTransceivers()) {
      transceiver.direction = transceiver.receiver.track?.kind === 'audio' && audio ? 'sendrecv' : 'recvonly';
    }
    await describe((await peer.createAnswer()) as never);
  };

  return {
    async offer(stream: MediaStream) {
      for (const track of stream.getTracks()) {
        const direction = track.kind === 'audio' ? (audioDirection ?? 'sendonly') : 'sendonly';
        peer.addTransceiver(track, { direction, streams: [stream] });
      }
      await describe((await peer.createOffer({})) as never);
    },
    receive(signals: LiveSignal[]) {
      for (const signal of signals) incoming = incoming.then(() => (closed ? undefined : apply(signal))).catch((error) => !closed && onError(error));
      return incoming;
    },
    close() {
      closed = true;
      peer.close();
    },
  };
}

export type Link = ReturnType<typeof createLink>;
