// src/services/rateLimiter.ts
// Shared production-capable sliding-window rate limiter abstraction with TTL cleanup.

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
}

interface RateLimitTracker {
  count: number;
  windowStart: number;
}

export class ProductionRateLimiter {
  private store: Map<string, RateLimitTracker> = new Map();
  private windowMs: number;
  private maxRequests: number;
  private cleanupInterval: NodeJS.Timeout;

  constructor(options: RateLimiterOptions) {
    this.windowMs = options.windowMs;
    this.maxRequests = options.maxRequests;

    // Periodically clean up expired entries every 10 minutes to prevent memory leaks
    this.cleanupInterval = setInterval(() => {
      const now = Date.now();
      for (const [key, tracker] of this.store.entries()) {
        if (now - tracker.windowStart > this.windowMs * 2) {
          this.store.delete(key);
        }
      }
    }, 10 * 60 * 1000);

    if (this.cleanupInterval.unref) {
      this.cleanupInterval.unref();
    }
  }

  public check(key: string): { allowed: boolean; remaining: number; resetInMinutes: number } {
    const now = Date.now();
    let tracker = this.store.get(key);

    if (!tracker || (now - tracker.windowStart) > this.windowMs) {
      tracker = { count: 1, windowStart: now };
      this.store.set(key, tracker);
      return {
        allowed: true,
        remaining: this.maxRequests - 1,
        resetInMinutes: Math.ceil(this.windowMs / 60000)
      };
    }

    if (tracker.count >= this.maxRequests) {
      const resetInMinutes = Math.ceil((tracker.windowStart + this.windowMs - now) / 60000);
      return {
        allowed: false,
        remaining: 0,
        resetInMinutes: Math.max(1, resetInMinutes)
      };
    }

    tracker.count += 1;
    return {
      allowed: true,
      remaining: this.maxRequests - tracker.count,
      resetInMinutes: Math.ceil((tracker.windowStart + this.windowMs - now) / 60000)
    };
  }

  public clear(): void {
    this.store.clear();
  }

  public getTracker(key: string): RateLimitTracker | undefined {
    return this.store.get(key);
  }

  public setTracker(key: string, tracker: RateLimitTracker): void {
    this.store.set(key, tracker);
  }
}
