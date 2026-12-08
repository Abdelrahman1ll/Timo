export default {
  starting: 'Starting…',
  kinds: { SCREEN: 'your screen (video only)', CAMERA: 'your camera and microphone', MICROPHONE: 'your microphone' },
  requestTitle: '{{name}} wants to start live viewing',
  requestBody: 'They want to view {{what}}. {{details}} Nothing starts unless you allow it, and you can stop sharing at any time.',
  requestDetails: {
    SCREEN: 'Your screen is shared as video only.',
    CAMERA: 'The parent may also speak through their microphone.',
    MICROPHONE: 'Only your microphone is shared.',
  },
  allow: 'Allow',
  decline: 'Decline',
  noticeTitle: 'Live viewing with {{name}}',
  noticeBody: 'Sharing {{what}}. Nothing is recorded.',
  banner: 'Sharing {{what}} with {{name}}',
  stop: 'Stop sharing',
  problems: {
    notifications: 'Allow notifications for Timo first, so you can always see when sharing is on.',
    permission: 'Nothing was shared, because Android’s permission was not given.',
    failed: 'The live connection failed and sharing stopped.',
  },
};
