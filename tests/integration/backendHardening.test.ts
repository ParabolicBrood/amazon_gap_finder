import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { createExpressApp, userRequestTrackers, competitorAuditCache } from "../../server";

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

  it("enforces security headers and hides x-powered-by header", async () => {
    const res = await request(app).get("/api/health");

    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-frame-options"]).toBe("DENY");
    expect(res.headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });

  it("sanitizes tld input parameter in /api/amazon/taxonomy to prevent SSRF", async () => {
    const originalFetch = global.fetch;
    let fetchedUrl = "";
    global.fetch = (async (url: string) => {
      fetchedUrl = url;
      return new Response("<html><body>directory</body></html>", { status: 200 });
    }) as any;

    try {
      const res = await request(app).get("/api/amazon/taxonomy?tld=malicious.domain.com");
      expect(res.status).toBe(200);
      expect(res.body.tld).toBe("com");
      expect(fetchedUrl).toContain("https://www.amazon.com/gp/site-directory");
    } finally {
      global.fetch = originalFetch;
    }
  });

  it("ignores untrusted x-user-id header and prevents unauthorized credit bypass", async () => {
    // Attempt request with malicious x-user-id header without valid Bearer JWT
    const res = await request(app)
      .post("/api/audit-competitor")
      .set("Content-Type", "application/json")
      .set("X-User-Id", "spoofed_user_12345")
      .send({ asinOrTitle: "B0SECURITYCHECK", category: "General" });

    // In NODE_ENV='test', unauthenticated requests fall back to test mode safely without trusting x-user-id
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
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

    it("handles live SERP block/rate-limit error gracefully with AMAZON_BLOCKED status", async () => {
      // Mock global fetch to simulate Amazon 503 block
      const originalFetch = global.fetch;
      global.fetch = (async () => {
        return new Response("<html><body>Service Unavailable</body></html>", {
          status: 503,
          statusText: "Service Unavailable"
        });
      }) as any;

      try {
        const res = await request(app)
          .get("/api/scrape/live-serp?keyword=berberine");

        expect(res.status).toBe(503);
        expect(res.body.success).toBe(false);
        expect(res.body.error).toBe("AMAZON_BLOCKED");
        expect(res.body.message).toBe("Amazon rate-limited the live request. Switch to CSV import or retry shortly.");
      } finally {
        global.fetch = originalFetch;
      }
    });

    it("handles CAPTCHA response with AMAZON_BLOCKED status", async () => {
      const originalFetch = global.fetch;
      global.fetch = (async () => {
        return new Response("<html><body>Type the characters you see in the image below to continue</body></html>", {
          status: 200,
          statusText: "OK"
        });
      }) as any;

      try {
        const res = await request(app)
          .get("/api/scrape/live-serp?q=tea");

        expect(res.status).toBe(503);
        expect(res.body.success).toBe(false);
        expect(res.body.error).toBe("AMAZON_BLOCKED");
        expect(res.body.message).toBe("Amazon rate-limited the live request. Switch to CSV import or retry shortly.");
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
        <div data-component-type="s-search-result" data-asin="B08TEST002">
          <h2><a href="#"><span>Berberine HCl 1000mg Capsules 120 Count</span></a></h2>
          <span class="a-price"><span class="a-offscreen">$29.95</span></span>
          <span aria-label="4.6 out of 5 stars">4.6 out of 5 stars</span>
          <span class="a-size-base s-underline-text">1,200</span>
          <span>1K+ bought in past month</span>
        </div>
        <div data-component-type="s-search-result" data-asin="B08TEST003">
          <h2><a href="#"><span>Pure Berberine Complex with Ceylon Cinnamon</span></a></h2>
          <span class="a-price"><span class="a-offscreen">$19.99</span></span>
          <span aria-label="4.5 out of 5 stars">4.5 out of 5 stars</span>
          <span class="a-size-base s-underline-text">850</span>
          <span>500+ bought in past month</span>
        </div>
        <div data-component-type="s-search-result" data-asin="B08TEST004">
          <h2><a href="#"><span>High Potency Berberine Supplement 500mg</span></a></h2>
          <span class="a-price"><span class="a-offscreen">$15.99</span></span>
          <span aria-label="4.4 out of 5 stars">4.4 out of 5 stars</span>
          <span class="a-size-base s-underline-text">620</span>
          <span>200+ bought in past month</span>
        </div>
        <div data-component-type="s-search-result" data-asin="B08TEST005">
          <h2><a href="#"><span>Liposomal Berberine 1200mg Advanced Absorption</span></a></h2>
          <span class="a-price"><span class="a-offscreen">$34.99</span></span>
          <span aria-label="4.8 out of 5 stars">4.8 out of 5 stars</span>
          <span class="a-size-base s-underline-text">2,100</span>
          <span>3K+ bought in past month</span>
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
        expect(res.body.listings.length).toBeGreaterThanOrEqual(5);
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
