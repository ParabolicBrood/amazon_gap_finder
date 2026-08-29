import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import {
  CircuitBreakerScraper,
  getGaussianJitter,
  CircuitOpenErrorPayload
} from '../../src/services/circuitBreakerScraper';

describe('CircuitBreakerScraper Unit Tests', () => {
  let breaker: CircuitBreakerScraper;

  beforeEach(() => {
    breaker = new CircuitBreakerScraper(2);
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('1. Assert 2 consecutive 429 errors trip the circuit breaker to OPEN', async () => {
    expect(breaker.getState()).toBe('CLOSED');

    // Failure 1: 429 error
    breaker.recordFailure({ status: 429, message: 'Too Many Requests' });
    expect(breaker.getState()).toBe('CLOSED');
    expect(breaker.getStatus().consecutiveFailures).toBe(1);

    // Failure 2: 429 error -> Trips circuit breaker to OPEN
    breaker.recordFailure({ status: 429, message: 'Too Many Requests' });
    expect(breaker.getState()).toBe('OPEN');
    expect(breaker.getStatus().consecutiveFailures).toBe(2);
    expect(breaker.getStatus().retryAfter).toBe(30);
  });

  it('2. Assert requests during OPEN state reject immediately without hitting the network', async () => {
    // Trip breaker to OPEN
    breaker.recordFailure({ status: 429 });
    breaker.recordFailure({ status: 429 });
    expect(breaker.getState()).toBe('OPEN');

    const networkSpy = vi.fn().mockResolvedValue('mock-response');

    // Attempting to execute should reject immediately with CIRCUIT_OPEN payload
    let caughtError: CircuitOpenErrorPayload | null = null;
    try {
      await breaker.execute(networkSpy);
    } catch (err: any) {
      caughtError = err;
    }

    expect(networkSpy).not.toHaveBeenCalled();
    expect(caughtError).not.toBeNull();
    expect(caughtError?.status).toBe('CIRCUIT_OPEN');
    expect(caughtError?.retryAfter).toBeGreaterThan(0);
    expect(caughtError?.message).toBe(
      'Amazon is currently throttling requests. Auto-cooling system active. Resuming shortly.'
    );
  });

  it('3. Assert state recovers to CLOSED after successful probe in HALF-OPEN state', async () => {
    // Trip breaker to OPEN
    breaker.recordFailure({ status: 429 });
    breaker.recordFailure({ status: 429 });
    expect(breaker.getState()).toBe('OPEN');

    // Fast-forward time by 30 seconds (30,000 ms)
    vi.advanceTimersByTime(30000);

    // State should now transition to HALF_OPEN
    expect(breaker.getState()).toBe('HALF_OPEN');

    // Successful probe request
    breaker.recordSuccess();

    expect(breaker.getState()).toBe('CLOSED');
    expect(breaker.getStatus().consecutiveFailures).toBe(0);
  });

  it('4. Assert HALF-OPEN probe failure extends cooldown by 60 seconds', async () => {
    // Trip breaker to OPEN
    breaker.recordFailure({ status: 429 });
    breaker.recordFailure({ status: 429 });
    expect(breaker.getState()).toBe('OPEN');

    // Advance 30 seconds to reach HALF_OPEN
    vi.advanceTimersByTime(30000);
    expect(breaker.getState()).toBe('HALF_OPEN');

    // Probe fails with 429 -> extends cooldown by 60 seconds
    breaker.recordFailure({ status: 429, message: 'CAPTCHA challenge' });
    expect(breaker.getState()).toBe('OPEN');
    expect(breaker.getStatus().retryAfter).toBe(60);
  });

  it('5. Assert Box-Muller Gaussian jitter calculates values in expected range [600ms, 900ms]', () => {
    for (let i = 0; i < 100; i++) {
      const jitter = getGaussianJitter(600, 900);
      expect(jitter).toBeGreaterThanOrEqual(600);
      expect(jitter).toBeLessThanOrEqual(900);
    }
  });

  it('6. Assert max 2 parallel worker limit in execution queue', async () => {
    const activeExecutions: number[] = [];
    let currentConcurrent = 0;
    let maxObservedConcurrent = 0;

    const mockTask = (id: number) => async () => {
      currentConcurrent += 1;
      if (currentConcurrent > maxObservedConcurrent) {
        maxObservedConcurrent = currentConcurrent;
      }
      activeExecutions.push(id);
      // Simulate task processing time
      await new Promise(r => setTimeout(r, 100));
      currentConcurrent -= 1;
      return `task-${id}-done`;
    };

    const p1 = breaker.execute(mockTask(1));
    const p2 = breaker.execute(mockTask(2));
    const p3 = breaker.execute(mockTask(3));

    // Advance time to allow tasks to be dispatched
    await vi.advanceTimersByTimeAsync(800);
    await vi.advanceTimersByTimeAsync(800);
    await vi.advanceTimersByTimeAsync(800);

    const results = await Promise.all([p1, p2, p3]);

    expect(results).toEqual(['task-1-done', 'task-2-done', 'task-3-done']);
    expect(maxObservedConcurrent).toBeLessThanOrEqual(2);
  });

  it('7. Assert telemetry subscription notifies listeners on state changes', async () => {
    const statusHistory: string[] = [];

    const unsubscribe = breaker.subscribe(status => {
      statusHistory.push(status.state);
    });

    // Trip circuit
    breaker.recordFailure({ status: 429 });
    breaker.recordFailure({ status: 429 });

    // Advance time to HALF_OPEN and query state
    vi.advanceTimersByTime(30000);
    breaker.getState();

    // Record success to recover to CLOSED
    breaker.recordSuccess();

    unsubscribe();

    expect(statusHistory).toContain('CLOSED');
    expect(statusHistory).toContain('OPEN');
    expect(statusHistory).toContain('HALF_OPEN');
  });
});
