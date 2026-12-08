/** Failed-login counter per email: 5 failures in 15 minutes lock that email for the rest of the window. */
export class LoginLimiter {
  private readonly fails = new Map<string, { count: number; resetAt: number }>();
  constructor(private readonly max = 5, private readonly windowMs = 15 * 60_000, private readonly now = () => Date.now()) {}

  isBlocked(key: string): boolean {
    const f = this.fails.get(key);
    if (!f) return false;
    if (f.resetAt <= this.now()) { this.fails.delete(key); return false; }
    return f.count >= this.max;
  }
  recordFailure(key: string): void {
    const f = this.fails.get(key);
    if (!f || f.resetAt <= this.now()) this.fails.set(key, { count: 1, resetAt: this.now() + this.windowMs });
    else f.count += 1;
  }
  reset(key: string): void { this.fails.delete(key); }
}
