type RateLimitDuration = '1 m' | '5 m' | '10 m' | '15 m' | '1 h';

interface RateLimitPolicyConfig {
  readonly limit: number;
  readonly window: RateLimitDuration;
  readonly windowMs: number;
  readonly prefix: string;
}

export const RATE_LIMIT_POLICIES = {
  invalidInvitePerSlug: {
    limit: 10,
    window: '15 m',
    windowMs: 15 * 60_000,
    prefix: 'rl:invalid-invite:slug',
  },
  invalidInvitePerIp: {
    limit: 25,
    window: '15 m',
    windowMs: 15 * 60_000,
    prefix: 'rl:invalid-invite:ip',
  },
  rsvpSubmitPerToken: {
    limit: 10,
    window: '1 h',
    windowMs: 60 * 60_000,
    prefix: 'rl:rsvp:token',
  },
  rsvpSubmitPerIp: {
    limit: 60,
    window: '15 m',
    windowMs: 15 * 60_000,
    prefix: 'rl:rsvp:ip',
  },
  wishPostPerWedding: {
    limit: 5,
    window: '15 m',
    windowMs: 15 * 60_000,
    prefix: 'rl:wish:wedding',
  },
  wishPostPerIp: {
    limit: 15,
    window: '15 m',
    windowMs: 15 * 60_000,
    prefix: 'rl:wish:ip',
  },
  wishTokenlessBurst: {
    limit: 20,
    window: '10 m',
    windowMs: 10 * 60_000,
    prefix: 'rl:wish:tokenless-burst',
  },
  designCssMiss: {
    limit: 30,
    window: '5 m',
    windowMs: 5 * 60_000,
    prefix: 'rl:design-css:miss',
  },
  authMagicLinkPerEmail: {
    limit: 3,
    window: '15 m',
    windowMs: 15 * 60_000,
    prefix: 'rl:auth:magic-link:email',
  },
  authMagicLinkPerIp: {
    limit: 10,
    window: '15 m',
    windowMs: 15 * 60_000,
    prefix: 'rl:auth:magic-link:ip',
  },
  aiGeneratePerUser: {
    limit: 5,
    window: '5 m',
    windowMs: 5 * 60_000,
    prefix: 'rl:ai:generate:user',
  },
  mediaUploadPerUser: {
    limit: 30,
    window: '10 m',
    windowMs: 10 * 60_000,
    prefix: 'rl:media:upload:user',
  },
  slugCheckPerUser: {
    limit: 30,
    window: '1 m',
    windowMs: 60_000,
    prefix: 'rl:slug:check:user',
  },
} as const satisfies Record<string, RateLimitPolicyConfig>;

export type RateLimitPolicyName = keyof typeof RATE_LIMIT_POLICIES;
