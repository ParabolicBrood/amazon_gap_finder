import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fetchLiveAmazonSuggestions } from '../../src/services/blueOceanMethodEngine';

describe('Resilient Scoped Autocomplete Fallbacks', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it('1. Returns suggestions when primary department alias fetch succeeds', async () => {
    const mockFetch = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes('alias=i%3Dgrocery') || url.includes('alias=i=grocery')) {
        return {
          ok: true,
          json: async () => ({ success: true, suggestions: ['organic matcha powder', 'matcha tea bags'], live: true })
        };
      }
      return { ok: false };
    });

    globalThis.fetch = mockFetch;

    const result = await fetchLiveAmazonSuggestions('matcha', 'US', 'i=grocery');
    expect(result).toEqual(['organic matcha powder', 'matcha tea bags']);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it('2. Automatically falls back to alias=aps when department-specific query returns 0 suggestions', async () => {
    const mockFetch = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes('alias=i%3Dtools') || url.includes('alias=i=tools')) {
        return {
          ok: true,
          json: async () => ({ success: true, suggestions: [], live: true })
        };
      }
      if (url.includes('alias=aps')) {
        return {
          ok: true,
          json: async () => ({ success: true, suggestions: ['precision screwdriver set'], live: true })
        };
      }
      return { ok: false };
    });

    globalThis.fetch = mockFetch;

    const result = await fetchLiveAmazonSuggestions('screwdriver', 'US', 'i=tools');
    expect(result).toEqual(['precision screwdriver set']);
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('3. Automatically falls back to alias=aps when department-specific fetch times out or errors', async () => {
    const mockFetch = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes('alias=i%3Dpets') || url.includes('alias=i=pets')) {
        throw new Error('Network timeout');
      }
      if (url.includes('alias=aps')) {
        return {
          ok: true,
          json: async () => ({ success: true, suggestions: ['dog lick mat', 'cat fountain'], live: true })
        };
      }
      return { ok: false };
    });

    globalThis.fetch = mockFetch;

    const result = await fetchLiveAmazonSuggestions('lick mat', 'US', 'i=pets');
    expect(result).toEqual(['dog lick mat', 'cat fountain']);
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it('4. Gracefully returns empty array when all fetches fail or time out without throwing', async () => {
    const mockFetch = vi.fn().mockRejectedValue(new Error('Network offline'));
    globalThis.fetch = mockFetch;

    const result = await fetchLiveAmazonSuggestions('unknown token', 'US', 'i=kitchen');
    expect(result).toEqual([]);
  });
});
