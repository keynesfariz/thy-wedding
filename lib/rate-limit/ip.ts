import { createHmac, randomBytes } from 'node:crypto';

const DEFAULT_CLIENT_IP = '127.0.0.1';
const DEV_HMAC_FALLBACK_SECRET = 'thy-wedding-dev-rate-limit-hmac-secret';
const IPV4_REGEX = /^(\d{1,3}\.){3}\d{1,3}$/;

type HeaderRecord = Record<string, string | null | undefined>;
type HeadersInput = Headers | HeaderRecord;

let ephemeralProdSecret: string | null = null;

function readHeader(headers: HeadersInput, name: string): string | null {
  if (headers instanceof Headers) {
    return headers.get(name);
  }

  const lower = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === lower && typeof value === 'string') {
      return value;
    }
  }

  return null;
}

function stripPortAndZone(raw: string): string {
  let cleaned = raw.trim();

  if (cleaned.startsWith('[')) {
    const closingBracket = cleaned.indexOf(']');
    if (closingBracket !== -1) {
      cleaned = cleaned.slice(1, closingBracket);
    }
  } else if (cleaned.includes('.') && cleaned.includes(':')) {
    const lastColon = cleaned.lastIndexOf(':');
    const maybeHost = cleaned.slice(0, lastColon);
    if (IPV4_REGEX.test(maybeHost)) {
      cleaned = maybeHost;
    }
  }

  const zoneIndex = cleaned.indexOf('%');
  if (zoneIndex !== -1) {
    cleaned = cleaned.slice(0, zoneIndex);
  }

  return cleaned.trim();
}

function unwrapIpv4MappedIpv6(ip: string): string {
  const lower = ip.toLowerCase();
  const mappedPrefix = '::ffff:';
  if (lower.startsWith(mappedPrefix)) {
    const candidate = lower.slice(mappedPrefix.length);
    if (IPV4_REGEX.test(candidate)) {
      return candidate;
    }
  }
  return lower;
}

function parseIpv4Tail(segment: string): [string, string] | null {
  if (!IPV4_REGEX.test(segment)) {
    return null;
  }

  const octets = segment.split('.').map(Number);
  if (octets.some((octet) => Number.isNaN(octet) || octet < 0 || octet > 255)) {
    return null;
  }

  const high = ((octets[0] << 8) | octets[1]).toString(16).padStart(4, '0');
  const low = ((octets[2] << 8) | octets[3]).toString(16).padStart(4, '0');
  return [high, low];
}

function expandIpv6Groups(ip: string): string[] | null {
  const parts = ip.split('::');
  if (parts.length > 2) {
    return null;
  }

  const expandPart = (part: string): string[] | null => {
    if (!part) return [];
    const tokens = part.split(':');
    const groups: string[] = [];

    for (let i = 0; i < tokens.length; i += 1) {
      const token = tokens[i];
      if (i === tokens.length - 1 && token.includes('.')) {
        const ipv4Groups = parseIpv4Tail(token);
        if (!ipv4Groups) return null;
        groups.push(...ipv4Groups);
      } else {
        if (!/^[0-9a-f]{1,4}$/.test(token)) return null;
        groups.push(token.padStart(4, '0'));
      }
    }

    return groups;
  };

  const left = expandPart(parts[0]);
  if (!left) return null;

  if (parts.length === 1) {
    return left.length === 8 ? left : null;
  }

  const right = expandPart(parts[1]);
  if (!right) return null;

  const missing = 8 - (left.length + right.length);
  if (missing < 1) return null;

  return [...left, ...Array<string>(missing).fill('0000'), ...right];
}

export function extractClientIp(headers: HeadersInput): string {
  const realIp = readHeader(headers, 'x-real-ip')?.trim();
  const forwardedFor = readHeader(headers, 'x-forwarded-for');
  const leftmostForwarded = forwardedFor
    ?.split(',')
    .map((entry) => entry.trim())
    .find((entry) => entry.length > 0);

  const candidate = realIp || leftmostForwarded;
  if (!candidate) {
    return DEFAULT_CLIENT_IP;
  }

  const cleaned = unwrapIpv4MappedIpv6(stripPortAndZone(candidate));
  return cleaned || DEFAULT_CLIENT_IP;
}

export function normalizeIp(ip: string): string {
  const cleaned = unwrapIpv4MappedIpv6(stripPortAndZone(ip));
  if (!cleaned) {
    return DEFAULT_CLIENT_IP;
  }

  if (!cleaned.includes(':')) {
    return cleaned;
  }

  const groups = expandIpv6Groups(cleaned);
  if (!groups) {
    return cleaned;
  }

  if (
    groups[0] === '0000' &&
    groups[1] === '0000' &&
    groups[2] === '0000' &&
    groups[3] === '0000' &&
    groups[4] === '0000' &&
    groups[5] === 'ffff'
  ) {
    const hi = parseInt(groups[6], 16);
    const lo = parseInt(groups[7], 16);
    return `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
  }

  return `${groups[0]}:${groups[1]}:${groups[2]}:${groups[3]}::/64`;
}

function resolveHmacSecret(): string {
  const configured = process.env.RATE_LIMIT_HMAC_SECRET;
  if (configured) {
    return configured;
  }

  if (process.env.NODE_ENV === 'production') {
    if (!ephemeralProdSecret) {
      ephemeralProdSecret = randomBytes(32).toString('hex');
      console.warn(
        JSON.stringify({
          event: 'rate_limit_hmac_secret_missing',
        }),
      );
    }

    return ephemeralProdSecret;
  }

  return DEV_HMAC_FALLBACK_SECRET;
}

export function hashRateLimitIdentifier(value: string): string {
  return createHmac('sha256', resolveHmacSecret()).update(value).digest('hex');
}

export function hashClientIp(headersOrIp: HeadersInput | string): string {
  const rawIp =
    typeof headersOrIp === 'string'
      ? headersOrIp
      : extractClientIp(headersOrIp);
  return hashRateLimitIdentifier(normalizeIp(rawIp));
}
