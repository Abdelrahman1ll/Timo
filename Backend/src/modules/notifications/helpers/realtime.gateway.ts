import { Logger } from '@nestjs/common';
import { OnGatewayInit, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import type { Server } from 'socket.io';
import type { AuthUser } from '../../../common/auth';
import { SessionVerifier } from '../../auth/helpers/session-verifier.service';
import type { PushMessage } from './push.service';

const room = (userId: string) => `user:${userId}`;

/**
 * Socket.IO channel to the apps that are open. A client connects with its access token as
 * `auth.token` and receives `message` events; closed apps are still reached by push.
 */
@WebSocketGateway()
export class RealtimeGateway implements OnGatewayInit {
  private readonly logger = new Logger(RealtimeGateway.name);
  @WebSocketServer() private server?: Server;

  constructor(private readonly sessions: SessionVerifier) {}

  afterInit(server: Server) {
    server.use((socket, next) => {
      this.sessions.verify(String(socket.handshake.auth.token ?? '')).then(
        (user) => {
          socket.data.user = user;
          void socket.join(room(user.id));
          next();
        },
        () => next(new Error('Unauthorized')),
      );
    });
  }

  /** Whether the app on this device is open and connected right now, on this server. */
  async connected(userId: string, deviceId: string): Promise<boolean> {
    if (!this.server) return false;
    const sockets = await this.server.in(room(userId)).fetchSockets();
    const here = sockets.map((socket) => socket.data.user as AuthUser).filter((user) => user.deviceId === deviceId);
    if (!here.length) return false;
    const live = await this.sessions.live(userId, here.map((user) => user.sessionId));
    return here.some((user) => live.has(user.sessionId));
  }

  /** Best effort: never fails the work that caused the message. Returns the devices it reached. */
  async send(userId: string, { title, body, data }: PushMessage, exceptDeviceId?: string | null): Promise<string[]> {
    if (!this.server) return [];
    const reached = new Set<string>();
    try {
      const sockets = await this.server.in(room(userId)).fetchSockets();
      if (!sockets.length) return [];
      const userOf = (socket: (typeof sockets)[number]) => socket.data.user as AuthUser;
      // A socket outlives the request that opened it, so its session is checked again.
      const live = await this.sessions.live(userId, sockets.map((socket) => userOf(socket).sessionId));
      for (const socket of sockets) {
        const { sessionId, deviceId } = userOf(socket);
        if (!live.has(sessionId)) socket.disconnect(true);
        else if (!exceptDeviceId || deviceId !== exceptDeviceId) {
          socket.emit('message', { title, body, data });
          if (deviceId) reached.add(deviceId);
        }
      }
    } catch (error) {
      this.logger.warn(`Socket message failed: ${(error as Error).message}`);
    }
    return [...reached];
  }
}
