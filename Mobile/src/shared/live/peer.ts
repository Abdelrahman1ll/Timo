import type { MediaStream, MediaStreamTrack } from 'react-native-webrtc';
import type { IceServer, LiveDiagnostics, LiveSignal } from '../api/types';

/** Loaded on first use, so builds without the native module still start. */
// eslint-disable-next-line @typescript-eslint/no-require-imports
export const webrtc = () => require('react-native-webrtc') as typeof import('react-native-webrtc');

interface Options {
  iceServers: IceServer[];
  send: (signal: LiveSignal) => Promise<unknown>;
  audioDirection?: 'sendonly' | 'sendrecv';
  answerAudio?: () => Promise<MediaStream>;
  onState?: (state: string) => void;
  onIceState?: (state: string) => void;
  onDiagnostics?: (report: LiveDiagnostics) => void;
  /** Screen sharing only: the side that shows its screen receives the other side's touches. */
  onInput?: (message: string) => void;
  /** The side that watches: whether the other phone can be touched. */
  onControl?: (available: boolean) => void;
  canControl?: () => Promise<boolean>;
  onTrack?: (stream: MediaStream, track: MediaStreamTrack, active: boolean) => void;
  onError: (reason?: unknown) => void;
}

/**
 * One WebRTC connection. The child sends video; camera sessions also allow microphone audio
 * in both directions. Screen sharing and microphone-only sessions remain child-to-parent.
 */
export function createLink({ iceServers, send, audioDirection, answerAudio, onState, onIceState, onDiagnostics, onTrack, onInput, onControl, canControl, onError }: Options) {
  const { RTCPeerConnection, RTCIceCandidate, RTCSessionDescription } = webrtc();
  // Copies: the library rewrites these objects, and the ones from the API are frozen.
  const peer = new RTCPeerConnection({ iceServers: iceServers.map((server) => ({ ...server })) });
  // The library types its events through a shim TypeScript cannot follow.
  const events = peer as unknown as { addEventListener(type: string, listener: (event: any) => void): void };
  let outgoing: Promise<unknown> = Promise.resolve();
  let incoming: Promise<unknown> = Promise.resolve();
  let described = false;
  let closed = false;
  const startedAt = Date.now();
  const unsent: LiveSignal[] = [];
  const early: NonNullable<LiveSignal['candidate']>[] = [];

  const diagnose = async (event: LiveDiagnostics['event']) => {
    const report: LiveDiagnostics = {
      event,
      connectionState: peer.connectionState,
      iceConnectionState: peer.iceConnectionState,
      iceGatheringState: peer.iceGatheringState,
      durationMs: Date.now() - startedAt,
    };
    try {
      const rows: Record<string, unknown>[] = [];
      (await peer.getStats()).forEach((value: unknown) => rows.push(value as Record<string, unknown>));
      const byId = new Map(rows.filter((row) => typeof row.id === 'string').map((row) => [row.id as string, row]));
      const transport = rows.find((row) => row.type === 'transport');
      const pair = typeof transport?.selectedCandidatePairId === 'string'
        ? byId.get(transport.selectedCandidatePairId)
        : rows.find((row) => row.type === 'candidate-pair' && row.selected === true);
      const local = pair && typeof pair.localCandidateId === 'string' ? byId.get(pair.localCandidateId) : undefined;
      if (local?.candidateType === 'host' || local?.candidateType === 'srflx' || local?.candidateType === 'prflx' || local?.candidateType === 'relay') {
        report.selectedCandidateType = local.candidateType;
      }
      if (local?.protocol === 'udp' || local?.protocol === 'tcp') report.selectedProtocol = local.protocol;
      if (transport?.dtlsState === 'new' || transport?.dtlsState === 'connecting' || transport?.dtlsState === 'connected' ||
          transport?.dtlsState === 'closed' || transport?.dtlsState === 'failed') {
        report.dtlsState = transport.dtlsState;
      }
      const inbound = rows.filter((row) => row.type === 'inbound-rtp');
      const frames = inbound.filter((row) => row.kind === 'video' || row.mediaType === 'video')
        .reduce((sum, row) => sum + (typeof row.framesReceived === 'number' ? row.framesReceived : 0), 0);
      const packets = inbound.filter((row) => row.kind === 'audio' || row.mediaType === 'audio')
        .reduce((sum, row) => sum + (typeof row.packetsReceived === 'number' ? row.packetsReceived : 0), 0);
      report.videoFramesReceived = Math.floor(frames);
      report.audioPacketsReceived = Math.floor(packets);
    } catch (error) {
      console.warn('Unable to collect live WebRTC diagnostics', error);
    }
    if (!closed) onDiagnostics?.(report);
  };

  // Touches go straight between the two phones, inside the same encrypted connection as the picture.
  type Channel = { readyState: string; send(data: string): void; addEventListener(type: string, listener: (event: any) => void): void };
  let channel: Channel | null = null;
  const say = (data: string) => {
    if (channel?.readyState === 'open') channel.send(data);
  };
  if (onInput) {
    channel = peer.createDataChannel('control') as unknown as Channel;
    channel.addEventListener('open', () => void canControl?.().then((available) => say(JSON.stringify({ control: available }))));
    channel.addEventListener('message', ({ data }) => !closed && onInput(String(data)));
  }
  events.addEventListener('datachannel', ({ channel: incomingChannel }) => {
    channel = incomingChannel as Channel;
    channel.addEventListener('message', ({ data }) => {
      try {
        onControl?.(JSON.parse(String(data)).control === true);
      } catch {
        // Anything else from the other phone is ignored.
      }
    });
  });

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
  events.addEventListener('connectionstatechange', () => {
    onState?.(peer.connectionState);
    void diagnose('state');
  });
  events.addEventListener('iceconnectionstatechange', () => {
    onIceState?.(peer.iceConnectionState);
    void diagnose('state');
  });
  events.addEventListener('icegatheringstatechange', () => void diagnose('state'));
  events.addEventListener('track', ({ streams, track }) => {
    const stream = streams[0];
    if (!stream) return;
    const changed = () => onTrack?.(stream, track, !track.muted && track.readyState === 'live');
    track.addEventListener('mute', changed);
    track.addEventListener('unmute', changed);
    changed();
    void diagnose('media');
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
    sendInput(input: object) {
      say(JSON.stringify(input));
    },
    receive(signals: LiveSignal[]) {
      for (const signal of signals) incoming = incoming.then(() => (closed ? undefined : apply(signal))).catch((error) => !closed && onError(error));
      return incoming;
    },
    async restartIce() {
      if (closed) return;
      peer.restartIce();
      await describe((await peer.createOffer({ iceRestart: true })) as never);
    },
    close() {
      onDiagnostics?.({
        event: 'ended',
        connectionState: peer.connectionState,
        iceConnectionState: peer.iceConnectionState,
        iceGatheringState: peer.iceGatheringState,
        durationMs: Date.now() - startedAt,
      });
      closed = true;
      peer.close();
    },
  };
}

export type Link = ReturnType<typeof createLink>;
