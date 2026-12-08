import { createHmac } from 'node:crypto';

export interface IceServer {
  urls: string | string[];
  username?: string;
  credential?: string;
}

const PUBLIC_STUN: IceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }];

function parseStunServers(configured: string): IceServer[] {
  if (!configured.trim()) return PUBLIC_STUN;
  const invalid = new Error('LIVE_ICE_SERVERS must contain only STUN servers; use TURN_URLS for authenticated TURN');
  let parsed: unknown;
  try {
    parsed = JSON.parse(configured);
  } catch {
    throw invalid;
  }
  const valid = (server: IceServer) => {
    const urls = typeof server?.urls === 'string' ? [server.urls] : server?.urls;
    return Array.isArray(urls) && urls.length > 0 && urls.every((url) => typeof url === 'string' && url.startsWith('stun:'));
  };
  if (!Array.isArray(parsed) || !parsed.every(valid)) throw invalid;
  return parsed;
}

function parseTurnUrls(configured: string): string[] {
  if (!configured.trim()) return [];
  const urls = configured.split(',').map((url) => url.trim());
  if (urls.some((url) => !/^turns?:[^@\s]+$/i.test(url))) {
    throw new Error('TURN_URLS must be comma-separated turn: or turns: URLs without embedded credentials');
  }
  return urls;
}

/** Builds coturn REST credentials that expire after the configured session window. */
export function iceServers(
  configuredStun: string,
  configuredTurnUrls: string,
  sharedSecret: string,
  sessionId: string,
  now = Date.now(),
  ttlSeconds = 3600,
): IceServer[] {
  const servers = parseStunServers(configuredStun);
  const urls = parseTurnUrls(configuredTurnUrls);
  if (!urls.length) return servers;
  if (sharedSecret.length < 32) throw new Error('TURN_SHARED_SECRET must be at least 32 characters when TURN_URLS is set');

  const username = `${Math.floor(now / 1000) + ttlSeconds}:${sessionId}`;
  const credential = createHmac('sha1', sharedSecret).update(username).digest('base64');
  return [...servers, { urls, username, credential }];
}
