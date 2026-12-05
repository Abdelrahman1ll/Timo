import { createHash, randomInt } from 'node:crypto';

/** No 0/O or 1/I, which people confuse when copying a code by hand. */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 8;
export const CODE_PATTERN = new RegExp(`^[${ALPHABET}]{${CODE_LENGTH}}$`);
export const CODE_TTL_MS = 10 * 60_000;

export const newCode = () => Array.from({ length: CODE_LENGTH }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
export const normalizeCode = (input: string) => input.replace(/[\s-]/g, '').toUpperCase();
export const hashCode = (code: string) => createHash('sha256').update(code).digest('hex');
