import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { lazyWithRetry } from '../../src/utils/lazyWithRetry';

describe('lazyWithRetry dynamic module loader', () => {
  it('1. Loads component successfully on the first attempt', async () => {
    const mockComponent = () => React.createElement('div', null, 'Loaded');
    const importFn = vi.fn().mockResolvedValue({ default: mockComponent });

    const LazyComp = lazyWithRetry(importFn, 3, 10);
    expect(LazyComp).toBeDefined();
    expect(typeof LazyComp.preload).toBe('function');

    const loadedModule = await LazyComp.preload();
    expect(loadedModule.default).toBe(mockComponent);
    expect(importFn).toHaveBeenCalledTimes(1);
  });

  it('2. Retries on initial failure and succeeds on subsequent attempt', async () => {
    const mockComponent = () => React.createElement('div', null, 'Loaded After Retry');
    let attempts = 0;

    const importFn = vi.fn().mockImplementation(async () => {
      attempts++;
      if (attempts < 2) {
        throw new TypeError('Failed to fetch dynamically imported module: net::ERR_CONNECTION_TIMED_OUT');
      }
      return { default: mockComponent };
    });

    const LazyComp = lazyWithRetry(importFn, 3, 10);
    const loadedModule = await LazyComp.preload();

    expect(loadedModule.default).toBe(mockComponent);
    expect(importFn).toHaveBeenCalledTimes(2);
  });

  it('3. Throws error after exhausting maximum retries (3 attempts)', async () => {
    const importFn = vi.fn().mockRejectedValue(
      new TypeError('Failed to fetch dynamically imported module: net::ERR_CONNECTION_TIMED_OUT')
    );

    const LazyComp = lazyWithRetry(importFn, 3, 10);

    await expect(LazyComp.preload()).rejects.toThrow('Failed to fetch dynamically imported module');
    expect(importFn).toHaveBeenCalledTimes(3);
  });

  it('4. Provides a working preload() method that can be called before render', async () => {
    const mockComponent = () => React.createElement('div', null, 'Preloaded View');
    const importFn = vi.fn().mockResolvedValue({ default: mockComponent });

    const LazyComp = lazyWithRetry(importFn);
    const result = await LazyComp.preload();

    expect(result.default).toBe(mockComponent);
    expect(importFn).toHaveBeenCalledTimes(1);
  });
});
