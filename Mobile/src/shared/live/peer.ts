import type { MediaStream } from 'react-native-webrtc';
import type { IceServer, LiveSignal } from '../api/types';

/** Loaded on first use, so builds without the native module still start. */
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const webrtc = () => require('react-native-webrtc') as typeof import('react-native-webrtc');

interface Options {
  iceServers: IceServer[];
  send: (signal: LiveSignal) => Promise<unknown>;
  onState?: (state: string) => void;
  onStream?: (stream: MediaStream) => void;
  onError: (reason?: unknown) => void;
}

/**
 * One WebRTC connection. Media goes one way only, child to parent: the child offers
 * send-only tracks and the parent answers receive-only.
 */
export function createLink({ iceServers, send, onState, onStream, onError }: Options) {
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
  events.addEventListener('track', ({ streams }) => streams[0] && onStream?.(streams[0]));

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
    for (const transceiver of peer.getTransceivers()) transceiver.direction = 'recvonly';
    await describe((await peer.createAnswer()) as never);
  };

  return {
    async offer(stream: MediaStream) {
      for (const track of stream.getTracks()) peer.addTransceiver(track, { direction: 'sendonly', streams: [stream] });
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
