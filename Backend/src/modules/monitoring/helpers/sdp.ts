const mediaSections = (sdp: string) => sdp.split(/^(?=m=)/m).filter((part) => part.startsWith('m='));
/** The channel that carries a parent's touches during screen sharing is data, not media. */
const isData = (section: string) => /^m=application /.test(section);
const activeSection = (section: string, kind: 'audio' | 'video') => new RegExp(`^m=${kind} [1-9]\\d*(?:/\\d+)? `).test(section);
const directionIs = (section: string, direction: 'sendrecv' | 'sendonly' | 'recvonly' | 'inactive') => {
  const directions = section.match(/^a=(sendrecv|sendonly|recvonly|inactive)\r?$/gm) ?? [];
  return directions.length === 1 && directions[0].replace(/\r$/, '') === `a=${direction}`;
};

/**
 * A parent only watches and listens: their description must not offer to send anything,
 * which is what keeps this from being a call.
 */
export function receivesOnly(sdp: string): boolean {
  const sections = mediaSections(sdp).filter((section) => !isData(section));
  return (
    sections.length > 0 &&
    sections.every(
      (section) =>
        (/^m=audio /.test(section) || /^m=video /.test(section)) &&
        (directionIs(section, 'recvonly') || directionIs(section, 'inactive')),
    )
  );
}

/** A camera session may send parent microphone audio, but never parent video. */
export function cameraAnswer(sdp: string): boolean {
  const sections = mediaSections(sdp);
  const audio = sections.filter((section) => activeSection(section, 'audio'));
  const video = sections.filter((section) => activeSection(section, 'video'));
  return (
    sections.length === 2 &&
    audio.length === 1 &&
    video.length === 1 &&
    directionIs(audio[0], 'sendrecv') &&
    directionIs(video[0], 'recvonly')
  );
}

/** Reject unexpected child media directions before relaying an offer. */
export function childOffer(kind: 'SCREEN' | 'CAMERA' | 'MICROPHONE', sdp: string): boolean {
  const sections = mediaSections(sdp);
  if (kind === 'CAMERA') {
    const audio = sections.filter((section) => activeSection(section, 'audio'));
    const video = sections.filter((section) => activeSection(section, 'video'));
    return (
      sections.length === 2 &&
      audio.length === 1 &&
      video.length === 1 &&
      directionIs(audio[0], 'sendrecv') &&
      directionIs(video[0], 'sendonly')
    );
  }
  const media = kind === 'SCREEN' ? sections.filter((section) => !isData(section)) : sections;
  const mediaKind = kind === 'SCREEN' ? 'video' : 'audio';
  return media.length === 1 && activeSection(media[0], mediaKind) && directionIs(media[0], 'sendonly');
}
