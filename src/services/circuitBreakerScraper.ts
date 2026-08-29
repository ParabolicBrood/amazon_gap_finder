/**
 * src/services/circuitBreakerScraper.ts
 * Adaptive Jitter Pacing and Auto-Recovery Circuit Breaker for Amazon Endpoints
 */

export type CircuitBreakerState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

export interface CircuitBreakerStatus {
  state: CircuitBreakerState;
  retryAfter: number; // Seconds remaining in OPEN/cooldown state
  consecutiveFailures: number;
  message: string;
}

export interface CircuitOpenErrorPayload {
  status: 'CIRCUIT_OPEN';
  retryAfter: number;
  message: string;
}

export function getGaussianJitter(minMs: number = 600, maxMs: number = 900): number {
  let u = 0, v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  // Box-Muller transform for standard normal N(0, 1)
  const num = Math.sqrt(-2.0 * Math.log(u)) * Math.cos(2.0 * Math.PI * v);
  const mean = (minMs + maxMs) / 2;
  const stdDev = (maxMs - minMs) / 6; // ~99.7% within [minMs, maxMs]
  const result = Math.round(mean + num * stdDev);
  return Math.min(maxMs, Math.max(minMs, result));
}

export class CircuitBreakerScraper {
  private state: CircuitBreakerState = 'CLOSED';
  private consecutiveFailures: number = 0;
  private cooldownUntil: number = 0;
  private maxConcurrent: number = 2;
  private activeWorkers: number = 0;
  private lastDispatchTime: number = 0;
  private listeners: Set<(status: CircuitBreakerStatus) => void> = new Set();
  private queue: Array<{
    fn: () => Promise<any>;
    resolve: (res: any) => void;
    reject: (err: any) => void;
  }> = [];

  constructor(maxConcurrent: number = 2) {
    this.maxConcurrent = maxConcurrent;
  }

  public getState(): CircuitBreakerState {
    this.checkStateTransition();
    return this.state;
  }

  public getStatus(): CircuitBreakerStatus {
    this.checkStateTransition();
    const now = Date.now();
    const remainingMs = Math.max(0, this.cooldownUntil - now);
    const retryAfter = Math.ceil(remainingMs / 1000);

    let message = '🟢 Live Amazon Connection: OK';
    if (this.state === 'OPEN') {
      message = `🟡 Cooling Down (Resuming in ${retryAfter}s)`;
    } else if (this.state === 'HALF_OPEN') {
      message = '🟡 Probe Mode Active (Testing Amazon Connection)';
    }

    return {
      state: this.state,
      retryAfter,
      consecutiveFailures: this.consecutiveFailures,
      message
    };
  }

  public subscribe(listener: (status: CircuitBreakerStatus) => void): () => void {
    this.listeners.add(listener);
    // Emit initial state
    listener(this.getStatus());

    return () => {
      this.listeners.delete(listener);
    };
  }

  private notifyListeners(): void {
    const status = this.getStatus();
    this.listeners.forEach(listener => {
      try {
        listener(status);
      } catch (err) {
        console.error('Error in CircuitBreaker listener:', err);
      }
    });
  }

  private checkStateTransition(): void {
    if (this.state === 'OPEN' && Date.now() >= this.cooldownUntil) {
      this.state = 'HALF_OPEN';
      this.notifyListeners();
    }
  }

  public recordSuccess(): void {
    this.consecutiveFailures = 0;
    if (this.state === 'HALF_OPEN') {
      this.state = 'CLOSED';
      this.cooldownUntil = 0;
      this.notifyListeners();
    } else if (this.state === 'CLOSED') {
      this.notifyListeners();
    }
  }

  public recordFailure(error?: any): void {
    const isRateLimitOrCaptcha = this.isThrottleOrCaptchaError(error);

    if (isRateLimitOrCaptcha) {
      this.consecutiveFailures += 1;

      if (this.state === 'HALF_OPEN') {
        // Extended cooldown on Half-Open probe failure: +60 seconds
        this.state = 'OPEN';
        this.cooldownUntil = Date.now() + 60000;
        this.notifyListeners();
      } else if (this.consecutiveFailures >= 2 || this.state === 'CLOSED') {
        if (this.consecutiveFailures >= 2) {
          // Trip to OPEN for 30 seconds
          this.state = 'OPEN';
          this.cooldownUntil = Date.now() + 30000;
          this.notifyListeners();
        }
      }
    }
  }

  public isThrottleOrCaptchaError(error?: any): boolean {
    if (!error) return true; // Default to rate-limit error if unknown failure in error path
    if (typeof error === 'object') {
      if (error.status === 429 || error.status === 'CIRCUIT_OPEN') return true;
      if (error.rateLimited === true) return true;
      const msg = (error.message || error.error || JSON.stringify(error)).toUpperCase();
      if (msg.includes('429') || msg.includes('THROTTL') || msg.includes('CAPTCHA') || msg.includes('RATE_LIMIT')) {
        return true;
      }
    } else if (typeof error === 'string') {
      const upper = error.toUpperCase();
      if (upper.includes('429') || upper.includes('THROTTL') || upper.includes('CAPTCHA') || upper.includes('RATE_LIMIT')) {
        return true;
      }
    }
    return false;
  }

  public reset(): void {
    this.state = 'CLOSED';
    this.consecutiveFailures = 0;
    this.cooldownUntil = 0;
    this.activeWorkers = 0;
    this.queue = [];
    this.notifyListeners();
  }

  public async execute<T>(requestFn: () => Promise<T>): Promise<T> {
    this.checkStateTransition();

    if (this.state === 'OPEN') {
      const now = Date.now();
      const remainingMs = Math.max(0, this.cooldownUntil - now);
      const retryAfter = Math.ceil(remainingMs / 1000);

      const circuitOpenPayload: CircuitOpenErrorPayload = {
        status: 'CIRCUIT_OPEN',
        retryAfter,
        message: 'Amazon is currently throttling requests. Auto-cooling system active. Resuming shortly.'
      };

      return Promise.reject(circuitOpenPayload);
    }

    return new Promise<T>((resolve, reject) => {
      this.queue.push({ fn: requestFn, resolve, reject });
      this.processQueue();
    });
  }

  private async processQueue(): Promise<void> {
    if (this.queue.length === 0 || this.activeWorkers >= this.maxConcurrent) {
      return;
    }

    this.checkStateTransition();
    if (this.state === 'OPEN') {
      // Reject queued items
      while (this.queue.length > 0) {
        const item = this.queue.shift();
        if (item) {
          const now = Date.now();
          const retryAfter = Math.ceil(Math.max(0, this.cooldownUntil - now) / 1000);
          item.reject({
            status: 'CIRCUIT_OPEN',
            retryAfter,
            message: 'Amazon is currently throttling requests. Auto-cooling system active. Resuming shortly.'
          });
        }
      }
      return;
    }

    // Adaptive token-bucket Gaussian jitter pacing check
    const now = Date.now();
    const jitterPacingMs = getGaussianJitter(600, 900);
    const elapsedSinceLastDispatch = now - this.lastDispatchTime;

    if (elapsedSinceLastDispatch < jitterPacingMs) {
      const delayNeeded = jitterPacingMs - elapsedSinceLastDispatch;
      setTimeout(() => this.processQueue(), delayNeeded);
      return;
    }

    const item = this.queue.shift();
    if (!item) return;

    this.activeWorkers += 1;
    this.lastDispatchTime = Date.now();

    try {
      const result = await item.fn();

      // Inspect result payload for rate limiting
      if (result && typeof result === 'object') {
        if ((result as any).status === 429 || (result as any).rateLimited || (result as any).error === 'AMAZON_RATE_LIMIT') {
          this.recordFailure(result);
        } else {
          this.recordSuccess();
        }
      } else {
        this.recordSuccess();
      }

      item.resolve(result);
    } catch (error) {
      this.recordFailure(error);
      item.reject(error);
    } finally {
      this.activeWorkers -= 1;
      this.processQueue();
    }
  }
}

export const circuitBreakerScraper = new CircuitBreakerScraper(2);
export default circuitBreakerScraper;
