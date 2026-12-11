import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { build, stub } from '../../../test/support/mocks';
import { FamiliesService } from '../families/families.service';
import { NotificationsService } from '../notifications/notifications.service';
import { SettingsService } from '../settings/settings.service';
import { SessionStore } from './helpers/session-store';
import { MonitoringService } from './monitoring.service';

const parent = { id: 'p1', sessionId: 'a', deviceId: 'pd' };
const child = { id: 'c1', sessionId: 'b', deviceId: 'cd' };
const cameraOfferSdp = 'v=0\r\nm=audio 9 RTP 111\r\na=sendrecv\r\nm=video 9 RTP 96\r\na=sendonly\r\n';
const cameraAnswerSdp = 'v=0\r\nm=audio 9 RTP 111\r\na=sendrecv\r\nm=video 9 RTP 96\r\na=recvonly\r\n';

describe('MonitoringService', () => {
  const families = { childOf: jest.fn(), membership: jest.fn(), memberByChild: jest.fn() };
  const notifications = { pushToUser: jest.fn(), isOnline: jest.fn(), nudge: jest.fn() };
  const setup = async (turnEnabled = false) =>
    (
      await build(MonitoringService, [], [
        SessionStore,
        stub(FamiliesService, families),
        stub(NotificationsService, notifications),
        stub(SettingsService, { get: jest.fn(async () => ({ language: 'en' })) }),
        stub(ConfigService, {
          get: (key: string) =>
            ({
              LIVE_ICE_SERVERS: '',
              TURN_URLS: turnEnabled ? 'turn:turn.example.com:3478?transport=udp' : '',
              TURN_SHARED_SECRET: turnEnabled ? 's'.repeat(32) : '',
              TURN_CREDENTIAL_TTL_SECONDS: 3600,
            })[key],
        }),
      ])
    ).subject;

  beforeEach(() => {
    jest.clearAllMocks();
    families.childOf.mockResolvedValue({ id: 'm1', child: { name: 'Omar' }, device: { id: 'cd', platform: 'ANDROID' } });
    families.membership.mockResolvedValue({ parentName: 'Mona' });
    families.memberByChild.mockResolvedValue({ id: 'm1', deviceId: 'cd' });
    notifications.isOnline.mockResolvedValue(true);
  });

  const open = async () => {
    const service = await setup();
    const { id } = await service.start(parent, 'c1', { kind: 'CAMERA' });
    return { service, id };
  };

  it('asks the child and shares nothing before they agree', async () => {
    const { service, id } = await open();
    expect(notifications.pushToUser).toHaveBeenCalledWith(
      'c1',
      expect.objectContaining({
        data: expect.objectContaining({ type: 'LIVE', sessionId: id }),
        reminder: expect.objectContaining({ ttlSeconds: 120 }),
      }),
    );
    expect(service.pending(child).session).toMatchObject({ id, status: 'REQUESTED', parentName: 'Mona' });
    await expect(service.signal(child, id, { type: 'offer', sdp: 'x' })).rejects.toThrow(ConflictException);
    await expect(service.accept(parent, id)).rejects.toThrow(NotFoundException);
  });

  it('gives both devices matching temporary TURN credentials for the authorized session', async () => {
    const service = await setup(true);
    const started = await service.start(parent, 'c1', { kind: 'SCREEN' });
    const accepted = await service.accept(child, started.id);
    expect(started.iceServers).toEqual(accepted.iceServers);
    expect(started.iceServers[1]).toMatchObject({
      urls: ['turn:turn.example.com:3478?transport=udp'],
      username: expect.stringMatching(/^\d+:.*$/),
      credential: expect.any(String),
    });
  });

  it('refuses a second request, a phone that is not Android and a parent without a phone', async () => {
    const { service } = await open();
    await expect(service.start(parent, 'c1', { kind: 'SCREEN' })).rejects.toThrow(ConflictException);
    families.childOf.mockResolvedValue({ id: 'm2', child: {}, device: { id: 'i', platform: 'IOS' } });
    await expect(service.start(parent, 'c2', { kind: 'SCREEN' })).rejects.toThrow(ConflictException);
    await expect(service.start({ ...parent, deviceId: null }, 'c1', { kind: 'SCREEN' })).rejects.toThrow(BadRequestException);
  });

  it('carries child media to the parent and only allows parent audio during camera viewing', async () => {
    const { service, id } = await open();
    await service.accept(child, id);
    await expect(service.signal(parent, id, { type: 'offer', sdp: 'x' })).rejects.toThrow(BadRequestException);
    await service.signal(child, id, { type: 'offer', sdp: cameraOfferSdp });
    await expect(service.read(parent, id, 0)).resolves.toMatchObject({ signals: [{ seq: 1, type: 'offer', sdp: cameraOfferSdp }] });
    await expect(service.read(child, id, 0)).resolves.toMatchObject({ signals: [] });
    await expect(
      service.signal(parent, id, {
        type: 'answer',
        sdp: 'v=0\r\nm=audio 9 RTP 111\r\na=sendrecv\r\nm=video 9 RTP 96\r\na=sendrecv\r\n',
      }),
    ).rejects.toThrow(BadRequestException);
    await service.signal(parent, id, { type: 'answer', sdp: cameraAnswerSdp });
    await expect(service.read(child, id, 0)).resolves.toMatchObject({ signals: [{ type: 'answer' }] });
  });

  it('lets either side end it, and hides it from other phones', async () => {
    const { service, id } = await open();
    await expect(service.read({ ...child, deviceId: 'other' }, id, 0)).rejects.toThrow(NotFoundException);
    await service.accept(child, id);
    await service.end(child, id);
    await expect(service.read(parent, id, 0)).resolves.toMatchObject({ status: 'ENDED', reason: 'child' });
    expect(service.pending(child).session).toBeNull();
  });

  it('ends when the child is disconnected from the family', async () => {
    const { service, id } = await open();
    await service.accept(child, id);
    families.memberByChild.mockResolvedValue(null);
    await expect(service.read(parent, id, 0)).resolves.toMatchObject({ status: 'ENDED', reason: 'disconnected' });
  });

  it('tells the parent of a refusal and switches cameras on request', async () => {
    const { service, id } = await open();
    await expect(service.camera(parent, id, 'back')).resolves.toMatchObject({ facing: 'back' });
    await service.decline(child, id);
    await expect(service.read(parent, id, 0)).resolves.toMatchObject({ reason: 'declined' });
    await expect(service.camera(parent, id, 'front')).rejects.toThrow(ConflictException);
  });
});
