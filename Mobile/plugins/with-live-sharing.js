const { withMainActivity } = require('expo/config-plugins');

const MARKER = '// timo: screen sharing service';

// react-native-webrtc captures the screen on Android only inside its own foreground
// service, which has to be switched on when the main activity is created.
const LINE = `    ${MARKER}
    com.oney.WebRTCModule.WebRTCModuleOptions.getInstance().enableMediaProjectionService = true
`;

module.exports = (config) =>
  withMainActivity(config, (activity) => {
    const { contents } = activity.modResults;
    if (contents.includes(MARKER)) return activity;
    if (!contents.includes('super.onCreate(')) throw new Error('with-live-sharing: MainActivity has no super.onCreate');
    activity.modResults.contents = contents.replace(/^([ \t]*super\.onCreate\()/m, `${LINE}$1`);
    return activity;
  });
