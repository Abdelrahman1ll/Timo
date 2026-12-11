// Publishes the app's current JavaScript to the backend, which hands it to phones a few at a time.
//
//   npm run update -- "what changed"      the server chooses the pace
//   npm run update -- "fix" --every 2     one new phone every 2 minutes
//   npm run update -- "urgent" --all      every phone at once
//   npm run update -- --list              how far each update has reached
//
// Needs TIMO_ADMIN_KEY (the server's ADMIN_API_KEY) in the environment or in Mobile/.env.local.
const { spawnSync } = require('node:child_process');
const { readFileSync, rmSync } = require('node:fs');
const { join } = require('node:path');
const { mobileDir, fail, adminKey, apiUrl, options, call, pace } = require('./publish-common');

const platform = 'android';

function expo(args, env, capture) {
  const result = spawnSync(`npx ${args}`, {
    cwd: mobileDir,
    env: { ...process.env, ...env },
    shell: true,
    encoding: 'utf8',
    stdio: capture ? ['ignore', 'pipe', 'inherit'] : 'inherit',
  });
  if (result.status !== 0) fail(`"npx ${args}" failed`);
  return result.stdout;
}

async function main() {
  const { message, everyMinutes, list } = options(process.argv.slice(2));
  const api = apiUrl();
  const headers = { 'x-admin-key': adminKey() };

  if (list) {
    const updates = await call(`${api}/updates`, { headers });
    if (!updates.length) return console.log('Nothing has been published yet.');
    return console.table(
      updates.map((u) => ({
        number: u.number,
        message: u.message,
        published: new Date(u.createdAt).toLocaleString(),
        'sent to': u.sentTo,
        'installed on': u.installedOn,
        phones: u.compatibleDevices,
      })),
    );
  }

  const env = { EXPO_PUBLIC_API_URL: api };
  // The fingerprint of the native code: only apps built from the same one take this update.
  const { runtimeVersion } = JSON.parse(expo(`expo-updates runtimeversion:resolve --platform ${platform}`, env, true));
  const expoClient = expo('expo config --type public --json', env, true);

  const outDir = join(mobileDir, 'dist', 'update');
  rmSync(outDir, { recursive: true, force: true });
  expo(`expo export --platform ${platform} --output-dir dist/update --clear`, env);
  const { bundle, assets } = JSON.parse(readFileSync(join(outDir, 'metadata.json'), 'utf8')).fileMetadata[platform];

  const form = new FormData();
  form.set('platform', platform);
  form.set('runtimeVersion', runtimeVersion);
  form.set('expoClient', expoClient.trim());
  if (message) form.set('message', message);
  if (everyMinutes !== undefined) form.set('everyMinutes', String(everyMinutes));

  const file = (path) => new Blob([readFileSync(join(outDir, path))]);
  form.append('files', file(bundle), 'bundle');
  const keys = new Map(assets.map((asset) => [asset.path.split(/[\\/]/).pop(), asset]));
  for (const [key, asset] of keys) form.append('files', file(asset.path), key);
  form.set('assets', JSON.stringify([...keys].map(([key, asset]) => ({ key, ext: asset.ext }))));

  console.log(`\nUploading to ${api} ...`);
  const published = await call(`${api}/updates`, { method: 'POST', headers, body: form });
  console.log(`\nUpdate ${published.number} is published: ${pace(published.intervalSeconds)}.`);
  if (published.compatibleDevices) {
    console.log(`${published.compatibleDevices} phones can take it.`);
  } else {
    console.log(
      'No phone with a matching app has checked in yet. If the native code changed since the last APK,\n' +
        'phones will not take this update until they install a new one (npm run release).',
    );
  }
}

main().catch((error) => fail(error.message));
