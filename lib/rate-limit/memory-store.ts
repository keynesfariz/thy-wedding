import {
  MAX_POLICY_WINDOW_MS,
  RATE_LIMIT_POLICIES,
  type RateLimitPolicyName,
} from './policies';

const MAX_BUCKETS_BEFORE_PRUNE = 10_000;

export interface RawRateLimitDecision {
  success: boolean;
  limit: number;
  remaining: number;
  reset: number;
}

const buckets = new Map<string, number[]>();

function pruneExpiredBuckets(nowMs: number, maxWindowMs: number): void {
  const cutoff = nowMs - maxWindowMs;
  for (const [bucketKey, timestamps] of buckets.entries()) {
    const latest = timestamps[timestamps.length - 1];
    if (latest === undefined || latest <= cutoff) {
      buckets.delete(bucketKey);
    }
  }
}

export function checkInMemorySlidingWindow(
  policy: RateLimitPolicyName,
  key: string,
  nowMs: number,
  consume = true,
): RawRateLimitDecision {
  const config = RATE_LIMIT_POLICIES[policy];
  const bucketKey = `${policy}:${key}`;
  const cutoff = nowMs - config.windowMs;

  if (buckets.size > MAX_BUCKETS_BEFORE_PRUNE) {
    pruneExpiredBuckets(nowMs, MAX_POLICY_WINDOW_MS);
  }

  const existing = buckets.get(bucketKey) ?? [];
  const active = existing.filter((timestamp) => timestamp > cutoff);

  if (active.length < config.limit) {
    if (consume) {
      active.push(nowMs);
      buckets.set(bucketKey, active);
    }
    return {
      success: true,
      limit: config.limit,
      remaining: config.limit - active.length,
      reset: (active[0] ?? nowMs) + config.windowMs,
    };
  }

  buckets.set(bucketKey, active);
  return {
    success: false,
    limit: config.limit,
    remaining: 0,
    reset: active[0] + config.windowMs,
  };
}

export function resetInMemoryRateLimitStore(): void {
  buckets.clear();
}
