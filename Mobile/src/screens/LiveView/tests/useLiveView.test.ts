import { act } from '@testing-library/react-native';
import type { MediaStream, MediaStreamTrack } from 'react-native-webrtc';
import { api } from '../../../shared/api/api';
import type { LiveSession, LiveUpdate } from '../../../shared/api/types';
import * as peer from '../../../shared/live/peer';
import type { Link } from '../../../shared/live/peer';
import * as liveWatch from '../../../shared/live/watch';
import { renderLogic } from '../../../shared/testing/app';
import { useLiveView } from '../logic/useLiveView';

describe('useLiveView', () => {
  afterEach(() => jest.restoreAllMocks());

  it('reports a request that could not be made', async () => {
    jest.spyOn(api, 'useStartLiveMutation').mockReturnValue([
      jest.fn(() => ({ unwrap: () => Promise.reject(new Error('offline')) })),
      {},
    ] as never);
    const { result } = await renderLogic(useLiveView);
    await act(() => result.current.start('SCREEN'));
    expect(result.current).toMatchObject({ phase: 'idle', busy: false });
    expect(result.current.failure).toBeTruthy();
  });

  it('does not report live until the native video view renders a frame', async () => {
    const session: LiveSession = {
      id: 'session-1',
      kind: 'SCREEN',
      facing: 'front',
      status: 'REQUESTED',
      reason: null,
      childId: 'child-1',
      childName: 'Omar',
      parentName: 'Mona',
    };
    const start = jest.fn(() => ({ unwrap: () => Promise.resolve({ ...session, childOnline: true, iceServers: [] }) }));
    jest.spyOn(api, 'useStartLiveMutation').mockReturnValue([start, {}] as never);
    jest.spyOn(api, 'useEndLiveMutation').mockReturnValue([jest.fn(), {}] as never);
    jest.spyOn(api, 'useSwitchLiveCameraMutation').mockReturnValue([jest.fn(), {}] as never);
    jest.spyOn(api, 'useSendLiveSignalMutation').mockReturnValue([jest.fn(), {}] as never);

    const link = { close: jest.fn(), receive: jest.fn().mockResolvedValue(undefined) } as unknown as Link;
    const createLink = jest.spyOn(peer, 'createLink').mockReturnValue(link);
    let update: ((value: LiveUpdate) => unknown) | undefined;
    jest.spyOn(liveWatch, 'watchSession').mockImplementation((_id, onUpdate) => {
      update = onUpdate;
      return { poke: jest.fn(), stop: jest.fn() };
    });

    const hook = await renderLogic(useLiveView);
    await act(() => hook.result.current.start('SCREEN'));
    await act(() => {
      update?.({ ...session, status: 'ACTIVE', signals: [] });
      createLink.mock.calls[0][0].onState?.('connected');
    });
    expect(hook.result.current.phase).toBe('connecting');

    const stream = { getAudioTracks: () => [], toURL: () => 'stream://screen' } as unknown as MediaStream;
    await act(() => createLink.mock.calls[0][0].onTrack?.(stream, { kind: 'video' } as MediaStreamTrack, true));
    expect(hook.result.current.phase).toBe('connecting');
    await act(() => hook.result.current.onVideoFrame());
    expect(hook.result.current.phase).toBe('live');
    expect(hook.result.current.hasVideoFrame).toBe(true);
    await act(() => hook.result.current.stop());
  });
});
