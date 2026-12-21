import { randomBytes } from 'node:crypto';

const BASE62_ALPHABET =
  '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const TOKEN_LENGTH = 12;
// 62 * 4 = 248; rejecting bytes >= 248 prevents modulo bias.
const MAX_UNBIASED_BYTE = 248;

export const RSVP_TOKEN_REGEX = /^[A-Za-z0-9]{12}$/;

export function generateRsvpToken(
  readBytes: (size: number) => Uint8Array = randomBytes,
): string {
  const chars: string[] = [];
  while (chars.length < TOKEN_LENGTH) {
    const chunk = readBytes(16);
    for (const byte of chunk) {
      if (byte >= MAX_UNBIASED_BYTE) continue;
      chars.push(BASE62_ALPHABET[byte % BASE62_ALPHABET.length]!);
      if (chars.length === TOKEN_LENGTH) break;
    }
  }
  return chars.join('');
}
