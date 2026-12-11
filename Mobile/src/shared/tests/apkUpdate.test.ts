import { wellbeing } from '../../../modules/timo-wellbeing';
import { findNewApk } from '../updates/apkUpdate';

jest.mock('../../../modules/timo-wellbeing', () => ({
  wellbeing: { canInstallApk: true, appVersionCode: jest.fn(async () => 2), downloadApk: jest.fn(async () => '/cache/new.apk') },
}));
jest.mock('../services/device', () => ({ deviceInfo: jest.fn(async () => ({ installationId: 'phone-123' })) }));
jest.mock('../config/env', () => ({ env: { apiUrl: 'https://api.test/api/v1' } }));

const dev = global as unknown as { __DEV__: boolean };
const answer = (status: number, body?: object) => ({ status, json: async () => body }) as unknown as Response;

describe('looking for a new APK', () => {
  const request = jest.spyOn(global, 'fetch');

  beforeAll(() => (dev.__DEV__ = false));
  afterAll(() => (dev.__DEV__ = true));
  beforeEach(() => jest.clearAllMocks());

  it('tells the server what it has and downloads what it is offered', async () => {
    request.mockResolvedValue(answer(200, { url: 'https://api.test/file', sha256: 'ab' }));
    await expect(findNewApk()).resolves.toBe('/cache/new.apk');
    expect(request).toHaveBeenCalledWith('https://api.test/api/v1/apk-releases/latest?versionCode=2&clientId=phone-123');
    expect(wellbeing.downloadApk).toHaveBeenCalledWith('https://api.test/file', 'ab');
  });

  it('does nothing when there is no newer version for this phone', async () => {
    request.mockResolvedValue(answer(204));
    await expect(findNewApk()).resolves.toBeNull();
    expect(wellbeing.downloadApk).not.toHaveBeenCalled();
  });

  it('stays quiet when the server cannot be reached', async () => {
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    request.mockRejectedValue(new Error('offline'));
    await expect(findNewApk()).resolves.toBeNull();
  });

  it('asks once however many ask at the same time', async () => {
    request.mockResolvedValue(answer(204));
    await Promise.all([findNewApk(), findNewApk()]);
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('is off in a development build', async () => {
    dev.__DEV__ = true;
    await expect(findNewApk()).resolves.toBeNull();
    expect(request).not.toHaveBeenCalled();
    dev.__DEV__ = false;
  });
});
