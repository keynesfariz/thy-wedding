const DURATION_MS = {
  '1 m': 60_000,
  '5 m': 5 * 60_000,
  '10 m': 10 * 60_000,
  '15 m': 15 * 60_000,
  '1 h': 60 * 60_000,
} as const;

type RateLimitDuration = keyof typeof DURATION_MS;

interface RateLimitPolicyConfig {
  readonly limit: number;
  readonly window: RateLimitDuration;
  readonly windowMs: number;
  readonly prefix: string;
}

function definePolicy(
  limit: number,
  window: RateLimitDuration,
  prefix: string,
): RateLimitPolicyConfig {
  return {
    limit,
    window,
    windowMs: DURATION_MS[window],
    prefix,
  };
}

export const RATE_LIMIT_POLICIES = {
  invalidInvitePerSlug: definePolicy(10, '15 m', 'rl:invalid-invite:slug'),
  invalidInvitePerIp: definePolicy(25, '15 m', 'rl:invalid-invite:ip'),
  rsvpSubmitPerToken: definePolicy(10, '1 h', 'rl:rsvp:token'),
  rsvpSubmitPerIp: definePolicy(60, '15 m', 'rl:rsvp:ip'),
  wishPostPerWedding: definePolicy(5, '15 m', 'rl:wish:wedding'),
  wishPostPerIp: definePolicy(15, '15 m', 'rl:wish:ip'),
  wishTokenlessBurst: definePolicy(20, '10 m', 'rl:wish:tokenless-burst'),
  designCssMiss: definePolicy(30, '5 m', 'rl:design-css:miss'),
  authMagicLinkPerEmail: definePolicy(3, '15 m', 'rl:auth:magic-link:email'),
  authMagicLinkPerIp: definePolicy(10, '15 m', 'rl:auth:magic-link:ip'),
  aiGeneratePerUser: definePolicy(5, '5 m', 'rl:ai:generate:user'),
  mediaUploadPerUser: definePolicy(30, '10 m', 'rl:media:upload:user'),
  slugCheckPerUser: definePolicy(30, '1 m', 'rl:slug:check:user'),
} as const satisfies Record<string, RateLimitPolicyConfig>;

export type RateLimitPolicyName = keyof typeof RATE_LIMIT_POLICIES;

export const MAX_POLICY_WINDOW_MS = Math.max(
  ...Object.values(RATE_LIMIT_POLICIES).map((policy) => policy.windowMs),
);
