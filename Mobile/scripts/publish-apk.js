// Builds a new APK and uploads it to the backend, which offers it to phones a few at a time.
// Needed when native code changed; for JavaScript alone use `npm run update`.
//
//   npm run release -- "what changed"          raises the version, builds, uploads
//   npm run release -- "fix" --every 2         one new phone every 2 minutes
//   npm run release -- "urgent" --all          every phone at once
//   npm run release -- "x" --upload-only       uploads the APK already built
//   npm run release -- --list                  how far each release has reached
//
// Needs TIMO_ADMIN_KEY (the server's ADMIN_API_KEY) in the environment or in Mobile/.env.local.
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { existsSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { mobileDir, fail, adminKey, apiUrl, options, call, pace } = require('./publish-common');

const CHUNK = 2 * 1024 * 1024;
const output = join(mobileDir, 'android', 'app', 'build', 'outputs', 'apk', 'release');

function run(command, env) {
  const result = spawnSync(command, { cwd: mobileDir, env: { ...process.env, ...env }, shell: true, stdio: 'inherit' });
  if (result.status !== 0) fail(`"${command}" failed`);
}

/** Phones install only a higher version code, so each release takes the next one. */
function raiseVersionCode(published) {
  const file = join(mobileDir, 'app.json');
  const text = readFileSync(file, 'utf8');
  const next = Math.max(JSON.parse(text).expo.android.versionCode, published) + 1;
  writeFileSync(file, text.replace(/("versionCode":\s*)\d+/, `$1${next}`));
  console.log(`Version code ${next}`);
}

function build(api, published) {
  raiseVersionCode(published);
  // Writes the new version and any native settings into android/.
  run('npx expo prebuild --platform android --no-install', { CI: '1' });
  run('node scripts/build-apk.js', {
    EXPO_PUBLIC_API_URL: api,
    // Phones only: leaving out the emulator architectures keeps the download smaller.
    ORG_GRADLE_PROJECT_reactNativeArchitectures: 'armeabi-v7a,arm64-v8a',
    // The default 512 MB for compiling Kotlin runs out once the app has this many native modules.
    GRADLE_OPTS: '-Dorg.gradle.jvmargs="-Xmx2560m -XX:MaxMetaspaceSize=1g"',
  });
}

async function upload(api, headers, { message, everyMinutes }) {
  const metadataFile = join(output, 'output-metadata.json');
  if (!existsSync(metadataFile)) fail('No APK has been built yet.');
  const { versionCode, versionName, outputFile } = JSON.parse(readFileSync(metadataFile, 'utf8')).elements[0];
  const apk = readFileSync(join(output, outputFile));
  const chunks = Math.ceil(apk.length / CHUNK);

  await call(`${api}/apk-releases`, {
    method: 'POST',
    headers: { ...headers, 'content-type': 'application/json' },
    body: JSON.stringify({
      versionCode,
      versionName,
      size: apk.length,
      sha256: createHash('sha256').update(apk).digest('hex'),
      chunks,
      ...(message ? { message } : {}),
      ...(everyMinutes !== undefined ? { everyMinutes } : {}),
    }),
  });
  for (let position = 0; position < chunks; position++) {
    const form = new FormData();
    form.append('chunk', new Blob([apk.subarray(position * CHUNK, (position + 1) * CHUNK)]), 'chunk');
    await call(`${api}/apk-releases/${versionCode}/chunks/${position}`, { method: 'PUT', headers, body: form });
    process.stdout.write(`\rUploading ${position + 1}/${chunks}`);
  }
  const published = await call(`${api}/apk-releases/${versionCode}/publish`, { method: 'POST', headers });
  console.log(`\n\nVersion ${versionName} (${versionCode}) is published: ${pace(published.intervalSeconds)}.`);
}

async function main() {
  const args = options(process.argv.slice(2), ['--upload-only']);
  const api = apiUrl();
  const headers = { 'x-admin-key': adminKey() };
  // Asked before building, so a wrong key or an unreachable server fails in seconds.
  const releases = await call(`${api}/apk-releases`, { headers });

  if (args.list) {
    if (!releases.length) return console.log('No APK has been published yet.');
    return console.table(
      releases.map((r) => ({
        version: `${r.versionName} (${r.versionCode})`,
        message: r.message,
        published: r.publishedAt ? new Date(r.publishedAt).toLocaleString() : 'upload not finished',
        'sent to': r.sentTo,
        'installed on': r.installedOn,
        phones: r.phones,
      })),
    );
  }

  if (!args['--upload-only']) build(api, Math.max(0, ...releases.filter((r) => r.publishedAt).map((r) => r.versionCode)));
  await upload(api, headers, args);
}

main().catch((error) => fail(error.message));
