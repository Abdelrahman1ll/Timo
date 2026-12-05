const fs = require('fs');
const path = require('path');

const EXTENSIONS = ['ActivityMonitor', 'ShieldConfig', 'ShieldAction'];

/**
 * Extensions cannot import the app's pod, so each gets a copy of the shared engine.
 * Must be listed before @bacons/apple-targets, which scans `targets/` when it runs.
 */
module.exports = function withShieldEngine(config) {
  const root = path.join(__dirname, '..');
  const source = path.join(root, 'modules', 'timo-wellbeing', 'ios', 'shield', 'ShieldEngine.swift');
  for (const extension of EXTENSIONS) {
    fs.copyFileSync(source, path.join(root, 'targets', extension, 'ShieldEngine.swift'));
  }
  return config;
};
