// Owned by platform. Fixed-window rate limit kept in memory (the API is one process): at most `limit` requests per
// window for each bucket (an API key, or the address of a caller without a valid key).
export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  /** Seconds until the window resets. */
  resetS: number;
}

export class RateLimiter {
  private readonly windows = new Map<string, { count: number; resetAt: number }>();

  constructor(readonly limit: number, readonly windowMs: number, private readonly now: () => number = Date.now) {}

  hit(bucket: string): RateLimitResult {
    const t = this.now();
    let w = this.windows.get(bucket);
    if (!w || w.resetAt <= t) {
      if (this.windows.size >= 10_000) this.prune(t);
      w = { count: 0, resetAt: t + this.windowMs };
      this.windows.set(bucket, w);
    }
    w.count++;
    return {
      allowed: w.count <= this.limit,
      limit: this.limit,
      remaining: Math.max(0, this.limit - w.count),
      resetS: Math.max(1, Math.ceil((w.resetAt - t) / 1000)),
    };
  }

  private prune(t: number) {
    for (const [k, w] of this.windows) if (w.resetAt <= t) this.windows.delete(k);
  }
}

/** Requests a minute per API key: PUBLIC_API_RATE_LIMIT in .env, 60 by default. */
export function publicApiLimit(env = process.env.PUBLIC_API_RATE_LIMIT): number {
  const n = Number(env);
  return Number.isInteger(n) && n > 0 ? n : 60;
}
