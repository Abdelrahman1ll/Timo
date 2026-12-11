// Downloads the Arabic voice that ships inside the Android app, so reminders can be
// read aloud on phones that have none. The files are too big for git; this runs
// before every build and does nothing when they are already there.
//   Engine: sherpa-onnx (Apache-2.0). Voice: Piper "kareem", Arabic.
const { spawnSync } = require('node:child_process');
const { createHash } = require('node:crypto');
const { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');

const RELEASES = 'https://github.com/k2-fsa/sherpa-onnx/releases/download';
// Stay on 1.x: from 2.0 the engine no longer turns text into sounds itself, and says nothing.
const ENGINE = {
  url: `${RELEASES}/v1.13.8/sherpa-onnx-static-link-onnxruntime-1.13.8.aar`,
  sha256: 'b22c3fc1b6a45666d28892bb2f7694beeb77a8362d7ebd77c1a5431ec9435471',
};
const VOICE = {
  name: 'vits-piper-ar_JO-kareem-medium-int8',
  url: `${RELEASES}/tts-models/vits-piper-ar_JO-kareem-medium-int8.tar.bz2`,
  sha256: '215910431bbe8236b77242b19d869a4eda6073e9cd424bec45b6d4a59a790d82',
};
/** Real phones only; emulator architectures would double the size. */
const ABIS = ['arm64-v8a', 'armeabi-v7a'];

const target = resolve(__dirname, '..', 'modules', 'timo-wellbeing', 'android', 'voice');
const done = join(target, `.${VOICE.sha256.slice(0, 12)}-${ENGINE.sha256.slice(0, 12)}`);
const windows = process.platform === 'win32';
// Windows' own tar reads zip files too; the one that comes with Git does not.
const tar = windows ? join(process.env.SystemRoot, 'System32', 'tar.exe') : 'tar';
// Windows' tar hangs on .bz2, so Git's bzip2 unpacks that layer first.
const gitBzip2 = windows ? join(process.env.ProgramFiles, 'Git', 'usr', 'bin', 'bzip2.exe') : '';
const bzip2 = existsSync(gitBzip2) ? gitBzip2 : 'bzip2';

function run(command, args) {
  const result = spawnSync(command, args, { stdio: 'inherit' });
  if (result.status !== 0) throw new Error(`${command} failed`);
}

async function download({ url, sha256 }, file) {
  console.log(`Downloading ${url}`);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Download failed (${response.status}): ${url}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  const actual = createHash('sha256').update(bytes).digest('hex');
  if (actual !== sha256) throw new Error(`Checksum mismatch for ${url}`);
  writeFileSync(file, bytes);
}

async function main() {
  if (existsSync(done)) return;
  const work = mkdtempSync(join(tmpdir(), 'timo-voice-'));
  try {
    const aar = join(work, 'engine.aar');
    const archive = join(work, 'voice.tar.bz2');
    await download(ENGINE, aar);
    await download(VOICE, archive);

    const engine = join(work, 'engine');
    mkdirSync(engine);
    if (windows) run(tar, ['-xf', aar, '-C', engine]);
    else run('unzip', ['-q', aar, '-d', engine]);
    if (windows) run(bzip2, ['-d', archive]);
    run(tar, ['-xf', windows ? archive.replace(/\.bz2$/, '') : archive, '-C', work]);

    rmSync(target, { recursive: true, force: true });
    mkdirSync(target, { recursive: true });
    cpSync(join(engine, 'classes.jar'), join(target, 'sherpa-onnx.jar'));
    for (const abi of ABIS) cpSync(join(engine, 'jni', abi), join(target, 'jniLibs', abi), { recursive: true });

    const voice = join(work, VOICE.name);
    const assets = join(target, 'assets', 'timo-voice');
    cpSync(voice, assets, { recursive: true });
    // Pronunciation data for languages this voice never reads.
    const espeak = join(assets, 'espeak-ng-data');
    for (const name of readdirSync(espeak)) {
      if (name.endsWith('_dict') && name !== 'ar_dict' && name !== 'en_dict') rmSync(join(espeak, name));
    }
    writeFileSync(done, '');
    console.log('Arabic voice is ready.');
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
