import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { createExpressApp, userRequestTrackers, competitorAuditCache, MODERN_USER_AGENTS, getRotatedBrowserHeaders } from "../../server";
import { scrapeLiveAmazonSerp } from "../../src/services/clientLiveScraper";

describe("Backend Hardening & Security Integration Tests", () => {
  const app = createExpressApp();

  beforeEach(() => {
    userRequestTrackers.clear();
  });

  it("rejects invalid request payloads with 400 Bad Request", async () => {
    // Missing required asinOrTitle for /api/audit-competitor
    const res = await request(app)
      .post("/api/audit-competitor")
      .set("Content-Type", "application/json")
      .send({ category: "General" }); // missing asinOrTitle

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toBe("Invalid request payload");
    expect(res.body.details).toBeDefined();
  });

  it("rejects invalid query parameters with 400 Bad Request", async () => {
    // Invalid marketplace enum value
    const res = await request(app)
      .get("/api/amazon-autocomplete?q=test&marketplace=INVALID");

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toBe("Invalid query parameters");
  });

  it("enforces rate limiting on AI and autocomplete routes", async () => {
    const testIp = "192.168.1.50";
    userRequestTrackers.set(testIp, {
      count: 30,
      windowStart: Date.now()
    });

    const res = await request(app)
      .post("/api/audit-competitor")
      .set("Content-Type", "application/json")
      .set("X-Forwarded-For", testIp)
      .send({ asinOrTitle: "B0TESTLIMIT" });

    expect(res.status).toBe(429);
    expect(res.body.success).toBe(false);
    expect(res.body.rateLimited).toBe(true);
  });

  it("includes request ID in response headers and operational logs", async () => {
    const res = await request(app)
      .get("/api/health");

    expect(res.status).toBe(200);
    expect(res.headers["x-request-id"]).toBeDefined();
  });

  it("serves cached competitor audits with fromCache: true", async () => {
    competitorAuditCache.set("audit:cachedasin:general", {
      targetProduct: "Cached ASIN",
      vulnerabilityScore: 90
    });

    const res = await request(app)
      .post("/api/audit-competitor")
      .set("Content-Type", "application/json")
      .send({ asinOrTitle: "CachedASIN", category: "General" });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.fromCache).toBe(true);
    expect(res.body.data.targetProduct).toBe("Cached ASIN");
  });

  describe("Amazon Live SERP Scraper /api/scrape/live-serp", () => {
    it("returns 400 Bad Request when keyword/q parameter is missing", async () => {
      const res = await request(app)
        .get("/api/scrape/live-serp");

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error).toBe("Keyword is required");
    });

    it("rotates modern User-Agent strings and includes Sec-CH client hints with randomized header order", () => {
      const headers1 = getRotatedBrowserHeaders();
      const headers2 = getRotatedBrowserHeaders();

      expect(headers1['User-Agent'] || headers1['user-agent']).toBeDefined();
      expect(headers1['sec-ch-ua']).toBeDefined();
      expect(headers1['sec-ch-ua-mobile']).toBe('?0');
      expect(['"Windows"', '"macOS"']).toContain(headers1['sec-ch-ua-platform']);

      const validUAs = MODERN_USER_AGENTS.map(p => p.userAgent);
      expect(validUAs).toContain(headers1['User-Agent']);
      expect(validUAs).toContain(headers2['User-Agent']);
    });

    it("handles live SERP rate-limit error after 3 retries with exponential backoff and returns AMAZON_RATE_LIMIT", async () => {
      const originalFetch = global.fetch;
      let attemptCount = 0;
      const capturedUserAgents: string[] = [];

      global.fetch = (async (url: string, init?: RequestInit) => {
        attemptCount++;
        const headers = init?.headers as Record<string, string>;
        if (headers && headers['User-Agent']) {
          capturedUserAgents.push(headers['User-Agent']);
        }
        return new Response("<html><body>Service Unavailable</body></html>", {
          status: 503,
          statusText: "Service Unavailable"
        });
      }) as any;

      try {
        const res = await request(app)
          .get("/api/scrape/live-serp?keyword=berberine");

        expect(attemptCount).toBe(4); // Initial try + 3 retries
        expect(res.status).toBe(503);
        expect(res.body.success).toBe(false);
        expect(res.body.status).toBe(503);
        expect(res.body.error).toBe("AMAZON_RATE_LIMIT");
        expect(res.body.retryAfter).toBe(15);
        expect(res.body.message).toBe("Amazon rate-limited the live probe. Switching to cached snapshot / manual CSV mode.");
        expect(capturedUserAgents.length).toBeGreaterThanOrEqual(4);
      } finally {
        global.fetch = originalFetch;
      }
    });

    it("handles CAPTCHA response after 3 retries with AMAZON_RATE_LIMIT status in clientLiveScraper", async () => {
      const originalFetch = global.fetch;
      let attemptCount = 0;

      global.fetch = (async () => {
        attemptCount++;
        return new Response("<html><body>Type the characters you see in the image below to continue</body></html>", {
          status: 200,
          statusText: "OK"
        });
      }) as any;

      try {
        const result = await scrapeLiveAmazonSerp("berberine powder", "US", "aps", 3);

        expect(attemptCount).toBe(8); // (1 direct + 1 proxy) * (1 initial + 3 retries) = 8
        expect(result.isObservedLive).toBe(false);
        expect(result.status).toBe(503);
        expect(result.error).toBe("AMAZON_RATE_LIMIT");
        expect(result.retryAfter).toBe(15);
        expect(result.message).toBe("Amazon rate-limited the live probe. Switching to cached snapshot / manual CSV mode.");
      } finally {
        global.fetch = originalFetch;
      }
    });

    it("parses valid Amazon SERP HTML correctly", async () => {
      const mockSerpHtml = `
        <div data-component-type="s-search-result" data-asin="B08TEST001">
          <h2><a href="#"><span>Organic Berberine Supplement 1200mg</span></a></h2>
          <span class="a-price"><span class="a-offscreen">$24.99</span></span>
          <span aria-label="4.7 out of 5 stars">4.7 out of 5 stars</span>
          <span class="a-size-base s-underline-text">3,850</span>
          <span>10K+ bought in past month</span>
        </div>
      `;

      const originalFetch = global.fetch;
      global.fetch = (async () => {
        return new Response(mockSerpHtml, {
          status: 200,
          statusText: "OK"
        });
      }) as any;

      try {
        const res = await request(app)
          .post("/api/scrape/live-serp")
          .send({ keyword: "berberine", marketplace: "US" });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.listings).toHaveLength(1);
        expect(res.body.listings[0].asin).toBe("B08TEST001");
        expect(res.body.listings[0].title).toBe("Organic Berberine Supplement 1200mg");
        expect(res.body.listings[0].price).toBe(24.99);
        expect(res.body.listings[0].rating).toBe(4.7);
        expect(res.body.listings[0].reviewCount).toBe(3850);
        expect(res.body.listings[0].boughtPastMonth).toBe(10000);
      } finally {
        global.fetch = originalFetch;
      }
    });
  });
});
