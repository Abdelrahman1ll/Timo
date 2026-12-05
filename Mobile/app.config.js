const fs = require('fs');
const path = require('path');

/** app.json holds the configuration; this only adds files that exist on some machines. */
module.exports = ({ config }) => {
  const result = { ...config };
  // Needed for Android push (FCM). It comes from your Firebase project and is not committed.
  // EAS cloud builds do not receive ignored files: there the path comes from a file environment variable.
  const services = process.env.GOOGLE_SERVICES_JSON || './google-services.json';
  if (fs.existsSync(path.resolve(__dirname, services))) {
    result.android = { ...result.android, googleServicesFile: services };
  }
  // Only for testing a release build against a local API. Never set it for a store build.
  if (process.env.TIMO_ALLOW_HTTP === '1') {
    result.plugins = result.plugins.map((plugin) =>
      Array.isArray(plugin) && plugin[0] === 'expo-build-properties'
        ? [plugin[0], { ...plugin[1], android: { usesCleartextTraffic: true } }]
        : plugin,
    );
  }
  return result;
};
