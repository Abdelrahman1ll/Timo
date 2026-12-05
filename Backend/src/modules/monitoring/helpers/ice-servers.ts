export interface IceServer {
  urls: string | string[];
  username?: string;
  credential?: string;
}

/** Without a TURN server, phones on different networks often cannot reach each other. */
const PUBLIC_STUN: IceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }];

export function iceServers(configured: string): IceServer[] {
  if (!configured.trim()) return PUBLIC_STUN;
  const invalid = new Error('LIVE_ICE_SERVERS must be a JSON array of { urls, username?, credential? }');
  let parsed: unknown;
  try {
    parsed = JSON.parse(configured);
  } catch {
    throw invalid;
  }
  const valid = (server: IceServer) => typeof server?.urls === 'string' || Array.isArray(server?.urls);
  if (!Array.isArray(parsed) || !parsed.every(valid)) throw invalid;
  return parsed as IceServer[];
}
