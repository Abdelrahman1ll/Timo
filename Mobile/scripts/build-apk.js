const { spawnSync } = require('node:child_process');
const { existsSync } = require('node:fs');
const { dirname, join, resolve } = require('node:path');

const mobileDir = resolve(__dirname, '..');
const androidDir = join(mobileDir, 'android');
const isWindows = process.platform === 'win32';
const buildType = process.argv.includes('--debug') ? 'debug' : 'release';

const env = { ...process.env };
const pathKey = Object.keys(env).find((k) => k.toLowerCase() === 'path') || 'PATH';
const extraPaths = [dirname(process.execPath)];

if (isWindows) {
  const defaultJavaHome = 'C:\\Program Files\\Android\\Android Studio\\jbr';
  if (!env.JAVA_HOME && existsSync(defaultJavaHome)) {
    env.JAVA_HOME = defaultJavaHome;
  }
  if (env.JAVA_HOME) {
    extraPaths.push(join(env.JAVA_HOME, 'bin'));
  }

  const defaultAndroidHome = join(env.LOCALAPPDATA || '', 'Android', 'Sdk');
  if (!env.ANDROID_HOME && existsSync(defaultAndroidHome)) {
    env.ANDROID_HOME = defaultAndroidHome;
  }
}

env[pathKey] = `${extraPaths.join(isWindows ? ';' : ':')}${isWindows ? ';' : ':'}${env[pathKey] || ''}`;

if (!existsSync(androidDir)) {
  const prebuild = spawnSync('npx', ['expo', 'prebuild', '--platform', 'android'], {
    cwd: mobileDir,
    env,
    stdio: 'inherit',
    shell: isWindows,
  });

  if (prebuild.status !== 0) {
    process.exit(prebuild.status ?? 1);
  }
}

const voice = spawnSync(process.execPath, [join(__dirname, 'fetch-voice.js')], { stdio: 'inherit' });
if (voice.status !== 0) {
  process.exit(voice.status ?? 1);
}

const gradleCmd = isWindows ? 'gradlew.bat' : './gradlew';
const gradleTask = `assemble${buildType[0].toUpperCase()}${buildType.slice(1)}`;
const result = spawnSync(gradleCmd, [gradleTask], {
  cwd: androidDir,
  env,
  stdio: 'inherit',
  shell: isWindows,
});

if (result.status !== 0) {
  process.exit(result.status ?? 1);
}

const apkPath = join(androidDir, 'app', 'build', 'outputs', 'apk', buildType, `app-${buildType}.apk`);
console.log(`\nAPK ready at: ${apkPath}`);

if (process.argv.includes('--install')) {
  const defaultAdb = join(env.LOCALAPPDATA || '', 'Android', 'Sdk', 'platform-tools', 'adb.exe');
  const adbCmd = isWindows && existsSync(defaultAdb) ? defaultAdb : 'adb';
  console.log('\nInstalling APK on connected Android device/emulator...');
  const installResult = spawnSync(adbCmd, ['install', '-r', apkPath], {
    cwd: mobileDir,
    env,
    stdio: 'inherit',
  });
  process.exit(installResult.status ?? 1);
}
