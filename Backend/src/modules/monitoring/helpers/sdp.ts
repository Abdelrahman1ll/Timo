/**
 * A parent only watches and listens: their description must not offer to send anything,
 * which is what keeps this from being a call.
 */
export function receivesOnly(sdp: string): boolean {
  const sections = sdp.split(/^(?=m=)/m).filter((part) => part.startsWith('m='));
  return (
    sections.length > 0 &&
    sections.every((section) => /^m=(audio|video) /.test(section) && /^a=(recvonly|inactive)\r?$/m.test(section))
  );
}
