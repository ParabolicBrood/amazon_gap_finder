import { describe, it, expect, vi, beforeEach } from "vitest";
import request from "supertest";
import { createExpressApp } from "../../server";
import {
  parseAutocompleteSuggestions,
  executeWithAdaptiveBackoff,
  getRotatingBrowserHeaders,
  getRandomFingerprint,
  MODERN_DESKTOP_FINGERPRINTS,
  AdaptiveScraperPacer,
  fetchLiveAutocompleteStream
} from "../../src/services/amazonScraperService";

describe("Live Scraper Resilience Pipeline", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe("1. Live Autocomplete Suggestion Parser", () => {
    it("cleanly formats real Amazon autocomplete responses with object values", () => {
      const rawData = {
        prefix: "coffee",
        suggestions: [
          { value: "coffee maker" },
          { value: "coffee grinder" },
          { value: "coffee beans" }
        ]
      };

      const result = parseAutocompleteSuggestions(rawData);
      expect(result).toEqual(["coffee maker", "coffee grinder", "coffee beans"]);
    });

    it("cleanly formats string array Amazon autocomplete responses", () => {
      const rawData = {
        prefix: "berberine",
        suggestions: ["berberine supplement", "berberine 1200mg", "berberine HCL"]
      };

      const result = parseAutocompleteSuggestions(rawData);
      expect(result).toEqual(["berberine supplement", "berberine 1200mg", "berberine HCL"]);
    });

    it("handles empty, missing, or malformed responses cleanly without injecting synthetic seed arrays", () => {
      expect(parseAutocompleteSuggestions(null)).toEqual([]);
      expect(parseAutocompleteSuggestions({})).toEqual([]);
      expect(parseAutocompleteSuggestions({ suggestions: [] })).toEqual([]);
      expect(parseAutocompleteSuggestions({ suggestions: "invalid" })).toEqual([]);
    });

    it("fetches live autocomplete suggestions via streamer", async () => {
      const mockSuggestions = {
        prefix: "magnesium",
        suggestions: [{ value: "magnesium glycinate" }, { value: "magnesium citrate" }]
      };

      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          status: 200,
          json: async () => mockSuggestions
        })
      );

      const res = await fetchLiveAutocompleteStream("magnesium", "US", "aps");
      expect(res.success).toBe(true);
      expect(res.suggestions).toEqual(["magnesium glycinate", "magnesium citrate"]);
    });
  });

  describe("2. Adaptive 429/503 Backoff Retry Logic", () => {
    it("triggers backoff retry logic on 429 and recovers successfully without dropping the daemon loop", async () => {
      let callCount = 0;
      const mockRequestFn = vi.fn().mockImplementation(async (headers: Record<string, string>, attempt: number) => {
        callCount++;
        if (callCount < 3) {
          return { status: 429, ok: false };
        }
        return { status: 200, ok: true, data: ["recovered item"] };
      });

      const fastPacer = new AdaptiveScraperPacer(1, 2);

      const res = await executeWithAdaptiveBackoff<string[]>(
        mockRequestFn,
        { maxRetries: 3, baseBackoffMs: 10, pacer: fastPacer },
        "US",
        "api"
      );

      expect(res.success).toBe(true);
      expect(res.data).toEqual(["recovered item"]);
      expect(res.attempts).toBe(3);
      expect(callCount).toBe(3);
    });

    it("returns RATE_LIMITED when all retry attempts fail with 429/503", async () => {
      const mockRequestFn = vi.fn().mockResolvedValue({ status: 429, ok: false });
      const fastPacer = new AdaptiveScraperPacer(1, 2);

      const res = await executeWithAdaptiveBackoff<string[]>(
        mockRequestFn,
        { maxRetries: 3, baseBackoffMs: 5, pacer: fastPacer },
        "US",
        "api"
      );

      expect(res.success).toBe(false);
      expect(res.rateLimited).toBe(true);
      expect(res.status).toBe("RATE_LIMITED");
      expect(res.attempts).toBe(4);
    });

    it("enforces adaptive pacer randomized jitter delay between requests", async () => {
      const pacer = new AdaptiveScraperPacer(450, 750);
      const jitter = pacer.getRandomJitterMs();
      expect(jitter).toBeGreaterThanOrEqual(450);
      expect(jitter).toBeLessThanOrEqual(750);
    });
  });

  describe("3. Rotating User-Agent & Modern Desktop Headers", () => {
    it("provides valid modern desktop browser fingerprints across Windows and macOS", () => {
      const fp = getRandomFingerprint();
      expect(fp).toBeDefined();
      expect(fp.userAgent).toMatch(/Mozilla\/5\.0/);
      expect(["Windows", "macOS"]).toContain(fp.secChUaPlatform.replace(/"/g, ""));
      expect(MODERN_DESKTOP_FINGERPRINTS).toContain(fp);
    });

    it("provides valid modern desktop header signatures with required Amazon headers", () => {
      const headers = getRotatingBrowserHeaders("US", "document");

      expect(headers["user-agent"]).toMatch(/Mozilla\/5\.0.*(Chrome|Edg|Safari)/);
      expect(headers["accept-language"]).toBe("en-US,en;q=0.9");
      expect(headers["sec-fetch-dest"]).toBe("document");
      expect(headers["sec-fetch-mode"]).toBe("navigate");
      expect(headers["sec-ch-ua"]).toBeDefined();
      expect(headers["sec-ch-ua-mobile"]).toBe("?0");
      expect(["\"Windows\"", "\"macOS\""]).toContain(headers["sec-ch-ua-platform"]);
      expect(headers["cookie"]).toMatch(/i18n-prefs=USD/);
    });

    it("configures localized headers for international marketplaces (UK, DE, CA)", () => {
      const ukHeaders = getRotatingBrowserHeaders("UK", "api");
      expect(ukHeaders["accept-language"]).toBe("en-GB,en;q=0.9");
      expect(ukHeaders["cookie"]).toMatch(/i18n-prefs=GBP/);

      const deHeaders = getRotatingBrowserHeaders("DE", "api");
      expect(deHeaders["accept-language"]).toBe("de-DE,de;q=0.9");
      expect(deHeaders["cookie"]).toMatch(/i18n-prefs=EUR/);

      const caHeaders = getRotatingBrowserHeaders("CA", "api");
      expect(caHeaders["accept-language"]).toBe("en-CA,en;q=0.9");
      expect(caHeaders["cookie"]).toMatch(/i18n-prefs=CAD/);
    });
  });

  describe("4. Express Endpoint Integration", () => {
    it("GET /api/amazon-autocomplete returns structured live suggestions", async () => {
      const app = createExpressApp();

      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          status: 200,
          json: async () => ({
            prefix: "coffee",
            suggestions: [{ value: "coffee maker" }, { value: "coffee grinder" }]
          })
        })
      );

      const res = await request(app).get("/api/amazon-autocomplete?q=coffee&marketplace=US");
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.suggestions).toEqual(["coffee maker", "coffee grinder"]);
      expect(res.body.prefix).toBe("coffee");
    });
  });
});
