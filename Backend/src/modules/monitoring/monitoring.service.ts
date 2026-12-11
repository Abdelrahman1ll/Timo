import { BadRequestException, ConflictException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Interval } from '@nestjs/schedule';
import { randomUUID } from 'node:crypto';
import type { AuthUser } from '../../common/auth';
import { found } from '../../common/ownership';
import type { Env } from '../../config/env';
import { FamiliesService } from '../families/families.service';
import { NotificationsService } from '../notifications/notifications.service';
import { SettingsService } from '../settings/settings.service';
import type { DiagnosticsDto } from './dto/diagnostics.dto';
import type { SignalDto } from './dto/signal.dto';
import type { StartSessionDto } from './dto/start-session.dto';
import { iceServers } from './helpers/ice-servers';
import { view, type Facing, type LiveSession, type Party } from './helpers/live-session';
import { requestText } from './helpers/request-text';
import { cameraAnswer, childOffer, receivesOnly } from './helpers/sdp';
import { ANSWER_MS, SessionStore } from './helpers/session-store';

const MOST_SIGNALS = 200;

/**
 * Brings a parent's phone and a child's phone together for one live viewing. The media travels
 * between them over WebRTC (through a TURN relay if one is needed): this server never receives it.
 * Nothing starts until the child accepts, and either side ends it at any time.
 */
@Injectable()
export class MonitoringService {
  private readonly logger = new Logger(MonitoringService.name);
  private readonly stunServers: string;
  private readonly turnUrls: string;
  private readonly turnSecret: string;
  private readonly turnCredentialTtl: number;

  constructor(
    private readonly store: SessionStore,
    private readonly families: FamiliesService,
    private readonly notifications: NotificationsService,
    private readonly settings: SettingsService,
    config: ConfigService<Env, true>,
  ) {
    this.stunServers = config.get('LIVE_ICE_SERVERS', { infer: true });
    this.turnUrls = config.get('TURN_URLS', { infer: true });
    this.turnSecret = config.get('TURN_SHARED_SECRET', { infer: true });
    this.turnCredentialTtl = config.get('TURN_CREDENTIAL_TTL_SECONDS', { infer: true });
    if (!this.turnUrls) this.logger.warn('Live monitoring has STUN only; cross-network connections may fail without TURN');
  }

  async start(user: AuthUser, childId: string, { kind, facing = 'front' }: StartSessionDto) {
    if (!user.deviceId) throw new BadRequestException('Sign in from a phone to view live');
    const { id: memberId, child, device } = await this.families.childOf(user.id, childId);
    if (device?.platform !== 'ANDROID') throw new ConflictException('Live viewing needs an Android child phone');
    const { parentName } = found(await this.families.membership(childId), 'Child');
    const { language } = await this.settings.get(childId);
    this.sweep();
    // Checked after the last wait, so two requests cannot both pass.
    if (this.store.openFor(childId)) throw new ConflictException('A live viewing of this child is already open');
    const now = Date.now();
    const session: LiveSession = {
      id: randomUUID(), kind, facing, parentId: user.id, parentDeviceId: user.deviceId, parentName,
      childId, childDeviceId: device.id, childName: child!.name, memberId, status: 'REQUESTED', reason: null,
      createdAt: now, acceptedAt: null, endedAt: null, seen: { PARENT: now, CHILD: now }, signals: [],
    };
    this.store.add(session);
    const childOnline = await this.notifications.isOnline(childId, device.id);
    const { title, body, ask, allow, decline } = requestText(language, parentName, kind);
    // Sent the way reminders are, so Android runs the app's own code even when it is closed.
    await this.notifications.pushToUser(childId, {
      title,
      body,
      data: { type: 'LIVE', sessionId: session.id, title, ask, allow, decline },
      reminder: { tag: `live:${session.id}`, channelId: 'reminders-s1v1', categoryId: 'timo.family', sound: true, ttlSeconds: ANSWER_MS / 1000 },
    });
    this.logger.log(JSON.stringify({ type: 'live_audit', action: 'started', sessionId: session.id, kind, parentId: user.id, childId, childOnline }));
    return { ...view(session), childOnline, iceServers: this.iceFor(session.id) };
  }

  /** What this child's phone is being asked, or is sharing, right now. */
  pending(user: AuthUser) {
    this.sweep();
    const session = this.store.openFor(user.id);
    return { session: session && session.childDeviceId === user.deviceId ? view(session) : null };
  }

  async accept(user: AuthUser, id: string) {
    const { session } = this.mine(user, id, 'CHILD');
    await this.verifyConnection(session);
    if (session.status !== 'REQUESTED') throw new ConflictException('This request is no longer waiting');
    const now = Date.now();
    Object.assign(session, { status: 'ACTIVE', acceptedAt: now, seen: { PARENT: session.seen.PARENT, CHILD: now } });
    await this.nudge(session.parentId);
    this.logger.log(JSON.stringify({ type: 'live_audit', action: 'accepted', sessionId: session.id, kind: session.kind, childId: session.childId }));
    return { ...view(session), iceServers: this.iceFor(session.id) };
  }

  async decline(user: AuthUser, id: string) {
    const { session } = this.mine(user, id, 'CHILD');
    if (session.status !== 'REQUESTED') throw new ConflictException('This request is no longer waiting');
    this.store.end(session, 'declined');
    await this.nudge(session.parentId);
    this.logger.log(JSON.stringify({ type: 'live_audit', action: 'declined', sessionId: session.id, childId: session.childId }));
  }

  async end(user: AuthUser, id: string) {
    const { session, party } = this.mine(user, id);
    if (this.store.end(session, party === 'PARENT' ? 'parent' : 'child')) {
      this.logger.log(JSON.stringify({ type: 'live_audit', action: 'ended', sessionId: session.id, endedBy: party, reason: session.reason }));
      await this.nudgeBoth(session);
    }
  }

  /** Each side asks this regularly; asking is also what keeps its end of the session alive. */
  async read(user: AuthUser, id: string, after: number) {
    const { session, party } = this.mine(user, id);
    await this.verifyConnection(session);
    session.seen[party] = Date.now();
    return { ...view(session), signals: session.signals.filter((s) => s.from !== party && s.seq > after) };
  }

  async signal(user: AuthUser, id: string, { type, sdp, candidate }: SignalDto) {
    const { session, party } = this.mine(user, id);
    if (session.status !== 'ACTIVE') throw new ConflictException('This viewing is not active');
    if (type === 'offer' && party !== 'CHILD') throw new BadRequestException('Only the child’s phone offers media');
    if (type === 'offer' && !childOffer(session.kind, sdp!)) throw new BadRequestException('The child’s offer has unexpected media');
    if (type === 'answer' && party !== 'PARENT') throw new BadRequestException('Only the parent’s phone answers');
    if (
      type === 'answer' &&
      !(session.kind === 'CAMERA' ? cameraAnswer(sdp!) : receivesOnly(sdp!))
    ) {
      throw new BadRequestException('A parent can only receive the child’s media and send microphone audio during camera viewing');
    }
    if (session.signals.length >= MOST_SIGNALS) throw new ConflictException('Too many connection messages');
    const body = type === 'candidate' ? { candidate: { candidate: candidate!.candidate, sdpMid: candidate!.sdpMid, sdpMLineIndex: candidate!.sdpMLineIndex } } : { sdp };
    session.signals.push({ seq: session.signals.length + 1, from: party, type, ...body });
    await this.nudge(party === 'PARENT' ? session.childId : session.parentId);
  }

  diagnostics(user: AuthUser, id: string, report: DiagnosticsDto) {
    const { session, party } = this.mine(user, id);
    this.logger.log(JSON.stringify({
      type: 'live_diagnostics',
      sessionId: session.id,
      party,
      parentDeviceId: session.parentDeviceId,
      childDeviceId: session.childDeviceId,
      event: report.event,
      connectionState: report.connectionState,
      iceConnectionState: report.iceConnectionState,
      iceGatheringState: report.iceGatheringState,
      selectedCandidateType: report.selectedCandidateType,
      selectedProtocol: report.selectedProtocol,
      dtlsState: report.dtlsState,
      videoFramesReceived: report.videoFramesReceived,
      audioPacketsReceived: report.audioPacketsReceived,
      durationMs: report.durationMs,
    }));
  }

  async camera(user: AuthUser, id: string, facing: Facing) {
    const { session } = this.mine(user, id, 'PARENT');
    if (session.kind !== 'CAMERA' || session.status === 'ENDED') throw new ConflictException('No camera is being viewed');
    session.facing = facing;
    await this.nudge(session.childId);
    return view(session);
  }

  @Interval(10_000)
  sweep() {
    for (const session of this.store.sweep()) void this.nudgeBoth(session);
  }

  /** Only the two phones of a session may touch it; to anyone else it does not exist. */
  private mine(user: AuthUser, id: string, only?: Party) {
    this.sweep();
    const session = this.store.get(id);
    const party: Party | null =
      session?.parentId === user.id && session.parentDeviceId === user.deviceId
        ? 'PARENT'
        : session?.childId === user.id && session.childDeviceId === user.deviceId
          ? 'CHILD'
          : null;
    return { session: found(party && (!only || party === only) ? session : null, 'Session'), party: party! };
  }

  /** Disconnecting the child, or moving them to another phone, ends what is open. */
  private async verifyConnection(session: LiveSession) {
    if (session.status === 'ENDED') return;
    const member = await this.families.memberByChild(session.childId);
    if (member?.id === session.memberId && member.deviceId === session.childDeviceId) return;
    if (this.store.end(session, 'disconnected')) await this.nudgeBoth(session);
  }

  private nudge(userId: string) {
    return this.notifications.nudge(userId, { type: 'LIVE' });
  }

  private iceFor(sessionId: string) {
    return iceServers(this.stunServers, this.turnUrls, this.turnSecret, sessionId, Date.now(), this.turnCredentialTtl);
  }

  private async nudgeBoth({ parentId, childId }: LiveSession) {
    await Promise.all([this.nudge(parentId), this.nudge(childId)]);
  }
}
