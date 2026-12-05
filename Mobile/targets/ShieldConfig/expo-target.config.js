/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: 'shield-config',
  bundleIdentifier: '.shieldconfig',
  deploymentTarget: '16.4',
  frameworks: ['DeviceActivity', 'FamilyControls', 'ManagedSettings', 'ManagedSettingsUI', 'UIKit'],
  entitlements: {
    'com.apple.developer.family-controls': true,
    'com.apple.security.application-groups': config.ios.entitlements['com.apple.security.application-groups'],
  },
});
