import { CODE_PATTERN, hashCode, newCode, normalizeCode } from './pairing-code';

describe('pairing codes', () => {
  it('are random and unambiguous', () => {
    const codes = Array.from({ length: 200 }, newCode);
    expect(codes.every((code) => CODE_PATTERN.test(code))).toBe(true);
    expect(new Set(codes).size).toBe(200);
    expect(codes.join('')).not.toMatch(/[01IO]/);
  });

  it('accept the way people type them', () => {
    expect(normalizeCode(' abcd-efgh ')).toBe('ABCDEFGH');
  });

  it('are stored only as a hash', () => {
    expect(hashCode('ABCDEFGH')).toMatch(/^[0-9a-f]{64}$/);
  });
});
