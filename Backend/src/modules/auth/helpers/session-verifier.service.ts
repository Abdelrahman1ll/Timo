import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { In, IsNull, MoreThan, Repository } from 'typeorm';
import type { AuthUser } from '../../../common/auth';
import { RefreshToken } from '../entities/refresh-token.entity';

/** Decides who an access token belongs to, for HTTP requests and sockets alike. */
@Injectable()
export class SessionVerifier {
  constructor(
    private readonly jwt: JwtService,
    @InjectRepository(RefreshToken) private readonly tokens: Repository<RefreshToken>,
  ) {}

  async verify(token: string): Promise<AuthUser> {
    let payload: { sub: string; sid: string; did: string | null };
    try {
      payload = await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('Invalid or expired access token');
    }
    const alive = await this.tokens.existsBy({ ...this.open(payload.sub), familyId: payload.sid });
    if (!alive) throw new UnauthorizedException('Session ended');
    return { id: payload.sub, sessionId: payload.sid, deviceId: payload.did };
  }

  /** Which of a user's sessions have not been logged out, revoked or expired. */
  async live(userId: string, sessionIds: string[]): Promise<Set<string>> {
    const rows = await this.tokens.find({
      where: { ...this.open(userId), familyId: In(sessionIds) },
      select: { id: true, familyId: true },
    });
    return new Set(rows.map((row) => row.familyId));
  }

  private open(userId: string) {
    return { userId, revokedAt: IsNull(), expiresAt: MoreThan(new Date()) };
  }
}
