import { AppUpdate } from '../entities/app-update.entity';
import { buildManifest, contentTypeFor, publicOrigin, sha256 } from './manifest';

describe('update manifest', () => {
  const hash = sha256(Buffer.from('code'));
  const update = Object.assign(new AppUpdate(), {
    id: '6f0e8c1a-1111-4222-8333-944455556666',
    createdAt: new Date('2027-01-01T00:00:00Z'),
    runtimeVersion: 'abc',
    number: 4,
    launchAsset: { hash, key: 'bundle', contentType: 'application/javascript', fileExtension: '.bundle' },
    assets: [{ hash, key: 'img', contentType: 'image/png', fileExtension: '.png' }],
    expoClient: { name: 'Timo' },
  });

  it('points every file at this server, with its hash in base64url', () => {
    const manifest = buildManifest(update, 'https://api.test/api/v1/updates/files');
    expect(manifest.launchAsset.url).toBe(`https://api.test/api/v1/updates/files/${hash}`);
    expect(manifest.launchAsset.hash).toBe(Buffer.from(hash, 'hex').toString('base64url'));
    expect(manifest.assets[0]).toMatchObject({ key: 'img', fileExtension: '.png' });
    expect(manifest).toMatchObject({ createdAt: '2027-01-01T00:00:00.000Z', extra: { expoClient: { name: 'Timo' }, number: 4 } });
  });

  it('names the type of a file from its extension', () => {
    expect(contentTypeFor('TTF')).toBe('font/ttf');
    expect(contentTypeFor('xyz')).toBe('application/octet-stream');
  });

  it('uses HTTPS except for a server on the local network', () => {
    expect(publicOrigin('timo.example.com', 'http')).toBe('https://timo.example.com');
    expect(publicOrigin('192.168.1.5:3000', 'http')).toBe('http://192.168.1.5:3000');
    expect(publicOrigin('localhost:3000', 'http')).toBe('http://localhost:3000');
  });
});
