// What publishing an update and publishing an APK share.
const { existsSync, readFileSync } = require('node:fs');
const { join, resolve } = require('node:path');

const mobileDir = resolve(__dirname, '..');

function fail(message) {
  console.error(`\n${message}`);
  process.exit(1);
}

function adminKey() {
  if (process.env.TIMO_ADMIN_KEY) return process.env.TIMO_ADMIN_KEY;
  const file = join(mobileDir, '.env.local');
  const line = existsSync(file) && readFileSync(file, 'utf8').match(/^TIMO_ADMIN_KEY=(.+)$/m);
  if (line) return line[1].trim().replace(/^["']|["']$/g, '');
  return fail('TIMO_ADMIN_KEY is not set. Add TIMO_ADMIN_KEY=<the server ADMIN_API_KEY> to Mobile/.env.local');
}

/** The server the released app talks to, the same one the APK is built for. */
function apiUrl() {
  const eas = JSON.parse(readFileSync(join(mobileDir, 'eas.json'), 'utf8'));
  const url = process.env.TIMO_UPDATE_API_URL || eas.build.preview.env.EXPO_PUBLIC_API_URL;
  return url.replace(/\/+$/, '');
}

/** A message, `--every <minutes>`, `--all`, `--list`, and any of the caller's own flags. */
function options(argv, flags = []) {
  const result = { message: '', everyMinutes: undefined, list: false };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--list') result.list = true;
    else if (argv[i] === '--all') result.everyMinutes = 0;
    else if (argv[i] === '--every') {
      result.everyMinutes = Number(argv[++i]);
      if (!Number.isInteger(result.everyMinutes) || result.everyMinutes < 0) fail('--every needs a whole number of minutes');
    } else if (flags.includes(argv[i])) result[argv[i]] = true;
    else if (argv[i].startsWith('--')) fail(`Unknown option ${argv[i]}`);
    else result.message = argv[i];
  }
  return result;
}

async function call(url, init) {
  const response = await fetch(url, init);
  const text = await response.text();
  if (response.status === 403) fail('The server refused the key: TIMO_ADMIN_KEY must equal its ADMIN_API_KEY.');
  if (!response.ok) fail(`The server answered ${response.status}: ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}

const pace = (seconds) => (seconds === 0 ? 'all at once' : `one new phone every ${Math.round((seconds / 60) * 10) / 10} minutes`);

module.exports = { mobileDir, fail, adminKey, apiUrl, options, call, pace };
