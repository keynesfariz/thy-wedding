import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import {
  checkInMemorySlidingWindow,
  claimInMemoryDedupeKey,
  type RawRateLimitDecision,
} from './memory-store';
import { RATE_LIMIT_POLICIES, type RateLimitPolicyName } from './policies';

export {
  extractClientIp,
  hashClientIp,
  hashRateLimitIdentifier,
  normalizeIp,
} from './ip';
export { resetInMemoryRateLimitStore } from './memory-store';
export { RATE_LIMIT_POLICIES, type RateLimitPolicyName } from './policies';
export { createRateLimitResponse, type RateLimitLocale } from './response';

export interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
  retryAfterSec: number;
  degraded?: boolean;
}

export interface RateLimitBackend {
  limit(
    policy: RateLimitPolicyName,
    key: string,
  ): Promise<RawRateLimitDecision>;
}

interface CheckRateLimitOptions {
  now?: () => number;
  backend?: RateLimitBackend;
}

interface DedupeClaimResult {
  claimed: boolean;
  degraded?: boolean;
}

export interface DedupeBackend {
  claim(key: string, ttlSeconds: number): Promise<boolean>;
}

interface ClaimDedupeOptions {
  now?: () => number;
  backend?: DedupeBackend;
}

let cachedUpstashKey: string | null = null;
let cachedUpstashRedis: Redis | null = null;
const cachedLimiters = new Map<RateLimitPolicyName, Ratelimit>();

function getUpstashRedis(): Redis | null {
  const url = process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) {
    return null;
  }

  const envKey = `${url}|${token}`;
  if (cachedUpstashKey !== envKey || !cachedUpstashRedis) {
    cachedUpstashKey = envKey;
    cachedUpstashRedis = new Redis({ url, token });
    cachedLimiters.clear();
  }

  return cachedUpstashRedis;
}

function getUpstashLimiter(policy: RateLimitPolicyName): Ratelimit | null {
  const redis = getUpstashRedis();
  if (!redis) {
    return null;
  }

  let limiter = cachedLimiters.get(policy);
  if (!limiter) {
    const config = RATE_LIMIT_POLICIES[policy];
    limiter = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(config.limit, config.window),
      prefix: config.prefix,
    });
    cachedLimiters.set(policy, limiter);
  }

  return limiter;
}

function toResult(
  decision: RawRateLimitDecision,
  nowMs: number,
): RateLimitResult {
  const retryAfterSec = decision.success
    ? 0
    : Math.max(1, Math.ceil((decision.reset - nowMs) / 1000));

  return {
    success: decision.success,
    limit: decision.limit,
    remaining: decision.remaining,
    reset: decision.reset,
    retryAfterSec,
  };
}

function failOpen(
  policy: RateLimitPolicyName,
  nowMs: number,
  error: unknown,
): RateLimitResult {
  const config = RATE_LIMIT_POLICIES[policy];
  const errorMessage =
    error instanceof Error ? error.message : 'Unknown rate-limit error';

  console.warn(
    JSON.stringify({
      event: 'rate_limit_backend_error',
      policy,
      errorMessage,
    }),
  );

  return {
    success: true,
    limit: config.limit,
    remaining: config.limit,
    reset: nowMs + config.windowMs,
    retryAfterSec: 0,
    degraded: true,
  };
}

async function runWithFailOpen(
  policy: RateLimitPolicyName,
  nowMs: number,
  execute: () => Promise<RawRateLimitDecision>,
): Promise<RateLimitResult> {
  try {
    const decision = await execute();
    return toResult(decision, nowMs);
  } catch (error) {
    return failOpen(policy, nowMs, error);
  }
}

export async function checkRateLimit(
  policy: RateLimitPolicyName,
  key: string,
  options?: CheckRateLimitOptions,
): Promise<RateLimitResult> {
  const nowMs = options?.now ? options.now() : Date.now();

  const backend = options?.backend;
  if (backend) {
    return runWithFailOpen(policy, nowMs, () => backend.limit(policy, key));
  }

  const upstashLimiter = getUpstashLimiter(policy);
  if (upstashLimiter) {
    return runWithFailOpen(policy, nowMs, () => upstashLimiter.limit(key));
  }

  const decision = checkInMemorySlidingWindow(policy, key, nowMs);
  return toResult(decision, nowMs);
}

export async function exhausted(policy: RateLimitPolicyName, key: string) {
  const now = Date.now();
  try {
    const limiter = getUpstashLimiter(policy);
    if (limiter) return (await limiter.getRemaining(key)).remaining <= 0;
    return !checkInMemorySlidingWindow(policy, key, now, false).success;
  } catch (error) {
    return !failOpen(policy, now, error).success;
  }
}

function failOpenDedupe(error: unknown): DedupeClaimResult {
  const errorMessage =
    error instanceof Error ? error.message : 'Unknown dedupe error';
  console.warn(
    JSON.stringify({
      event: 'dedupe_backend_error',
      errorMessage,
    }),
  );
  return { claimed: true, degraded: true };
}

export async function claimDedupeKey(
  key: string,
  ttlSeconds = 600,
  options?: ClaimDedupeOptions,
): Promise<DedupeClaimResult> {
  if (options?.backend) {
    try {
      const claimed = await options.backend.claim(key, ttlSeconds);
      return { claimed };
    } catch (error) {
      return failOpenDedupe(error);
    }
  }

  const redis = getUpstashRedis();
  if (redis) {
    try {
      const response = await redis.set(key, '1', { nx: true, ex: ttlSeconds });
      return { claimed: response === 'OK' };
    } catch (error) {
      return failOpenDedupe(error);
    }
  }

  const nowMs = options?.now ? options.now() : Date.now();
  return { claimed: claimInMemoryDedupeKey(key, ttlSeconds, nowMs) };
}
