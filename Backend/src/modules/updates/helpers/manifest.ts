import { createHash } from 'node:crypto';
import type { AppUpdate, UpdateAsset } from '../entities/app-update.entity';

export const sha256 = (data: Buffer) => createHash('sha256').update(data).digest('hex');

const CONTENT_TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  ttf: 'font/ttf',
  otf: 'font/otf',
  wav: 'audio/wav',
  mp3: 'audio/mpeg',
  mp4: 'video/mp4',
  json: 'application/json',
};

export const contentTypeFor = (extension: string) => CONTENT_TYPES[extension.toLowerCase()] ?? 'application/octet-stream';

/** The manifest of the Expo Updates protocol, version 1. `filesUrl` is where the files are downloaded from. */
export function buildManifest(update: AppUpdate, filesUrl: string) {
  const asset = ({ hash, key, contentType, fileExtension }: UpdateAsset) => ({
    key,
    contentType,
    fileExtension,
    // The protocol wants the same hash in base64url.
    hash: Buffer.from(hash, 'hex').toString('base64url'),
    url: `${filesUrl}/${hash}`,
  });
  return {
    id: update.id,
    createdAt: update.createdAt.toISOString(),
    runtimeVersion: update.runtimeVersion,
    launchAsset: asset(update.launchAsset),
    assets: update.assets.map(asset),
    metadata: {},
    extra: { expoClient: update.expoClient, number: update.number },
  };
}

/**
 * The address phones reach this server at. Behind a host's proxy the request itself looks like
 * plain HTTP, which a released app refuses, so only a server on a local network is left as it is.
 */
export function publicOrigin(host: string, protocol: string): string {
  const local = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host);
  return `${local ? protocol : 'https'}://${host}`;
}
