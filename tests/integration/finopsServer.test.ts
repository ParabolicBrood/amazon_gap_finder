import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { 
  createExpressApp, 
  nicheScanCache, 
  competitorAuditCache, 
  reviewTeardownCache, 
  userRequestTrackers 
} from "../../server";

describe("PHASE 2: FinOps & API Stress Tests", () => {
  const app = createExpressApp();

  beforeEach(() => {
    // Clear in-memory rate limiter trackers and caches before each test
    userRequestTrackers.clear();
  });

  // 1. In-Memory LRU Cache Hit Verification
  describe("Cache Hit Verification & Redundant Token Defense", () => {
    it("intercepts duplicate /api/scan-niche requests and returns fromCache: true instantly", async () => {
      const payload = {
        query: "ergonomic matcha whisk",
        category: "Kitchen & Dining",
        targetPriceRange: "$25 - $45",
        minMargin: "40%"
      };

      // Seed cache matching the server's cacheKey format: niche:query:category:targetPriceRange
      const cacheKey = "niche:ergonomic matcha whisk:kitchen & dining:$25 - $45";
      nicheScanCache.set(cacheKey, [{ id: "seed-1", title: "Ergonomic Matcha Whisk" }]);

      // Request fromCache check
      const start = Date.now();
      const res1 = await request(app)
        .post("/api/scan-niche")
        .set("Content-Type", "application/json")
        .set("X-Forwarded-For", "192.168.1.100")
        .send(JSON.stringify(payload));
      const durationMs = Date.now() - start;

      expect(res1.status).toBe(200);
      expect(res1.body.success).toBe(true);
      expect(res1.body.fromCache).toBe(true);
      expect(Array.isArray(res1.body.data)).toBe(true);
      expect(durationMs).toBeLessThan(150); // Sub-150ms RAM latency
    });

    it("caches competitor reverse audits across multiple calls", async () => {
      const cacheKey = "audit:b0b8test99:kitchen & dining";
      competitorAuditCache.set(cacheKey, {
        targetAsinOrTitle: "B0B8TEST99",
        estimatedMonthlyRevenue: 45000,
        estimatedMonthlyUnits: 1200,
        overallVulnerabilityScore: 78,
        unindexedGapKeywords: [],
        topReviewComplaints: ["handle loose"],
        listingWeaknesses: ["low images"],
        recommendedBundlingOrImprovement: "Upgrade alloy",
        targetPriceToDisrupt: 29.99,
        estimatedBreakEvenPpc: 1.10,
        unfairAdvantageAngles: ["Bundle travel case"]
      });

      const auditPayload = {
        asinOrTitle: "B0B8TEST99",
        category: "Kitchen & Dining"
      };

      const res = await request(app)
        .post("/api/audit-competitor")
        .set("Content-Type", "application/json")
        .set("X-Forwarded-For", "192.168.1.101")
        .send(JSON.stringify(auditPayload));

      expect(res.status).toBe(200);
      expect(res.body.fromCache).toBe(true);
      expect(res.body.data.targetAsinOrTitle).toBe("B0B8TEST99");
    });
  });

  // 2. Sliding-Window Rate Limiter Enforcement (30 calls/hr max)
  describe("Sliding-Window Rate Limiter Enforcement", () => {
    it("tracks user calls and strictly blocks call 31 with HTTP 429 Too Many Requests", async () => {
      const testIp = "10.0.0.42";
      
      // Simulate user already having made 30 requests in the current hour window
      userRequestTrackers.set(testIp, {
        count: 30,
        windowStart: Date.now()
      });

      // Request 31 from the SAME IP must be rejected immediately by middleware
      const res31 = await request(app)
        .post("/api/audit-competitor")
        .set("Content-Type", "application/json")
        .set("X-Forwarded-For", testIp)
        .send(JSON.stringify({ asinOrTitle: "B0RATE_TEST_31", category: "General" }));

      expect(res31.status).toBe(429);
      expect(res31.body.success).toBe(false);
      expect(res31.body.rateLimited).toBe(true);
      expect(res31.body.retryAfterMinutes).toBeGreaterThanOrEqual(1);
      expect(res31.body.error).toContain("AI Quota Exceeded");
    });

    it("allows requests from different client IPs without cross-interference", async () => {
      const cappedIp = "10.0.0.42";
      userRequestTrackers.set(cappedIp, {
        count: 30,
        windowStart: Date.now()
      });

      // Different IP should succeed normally (hits cache or route)
      const cachedKey = "audit:b0diff_ip:general";
      competitorAuditCache.set(cachedKey, { targetAsinOrTitle: "B0DIFF_IP" });

      const resOtherIp = await request(app)
        .post("/api/audit-competitor")
        .set("Content-Type", "application/json")
        .set("X-Forwarded-For", "10.0.0.99")
        .send(JSON.stringify({ asinOrTitle: "B0DIFF_IP", category: "General" }));

      expect(resOtherIp.status).toBe(200);
      expect(resOtherIp.body.success).toBe(true);
    });
  });

  // 3. Deterministic Listing Route (Zero-Cost Execution)
  describe("Deterministic Zero-Cost Listing Route", () => {
    it("executes /api/generate-listing instantly without triggering external LLMs", async () => {
      const start = Date.now();
      const res = await request(app)
        .post("/api/generate-listing")
        .set("Content-Type", "application/json")
        .send(JSON.stringify({
          productTitle: "Silicone Handle Grip",
          coreKeyword: "handle grip",
          category: "Sports & Outdoors",
          gapKeywords: ["anti slip grip", "ergonomic dumbbell wrap"]
        }));
      const durationMs = Date.now() - start;

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.source).toBe("deterministic-math-engine");
      expect(durationMs).toBeLessThan(50);
    });
  });

  // 0. Production Healthcheck Endpoint
  describe("Healthcheck Endpoint", () => {
    it("returns 200 with status: healthy, uptime, version 2.4.0, and timestamp", async () => {
      const res = await request(app).get("/api/health");
      expect(res.status).toBe(200);
      expect(res.body.status).toBe("healthy");
      expect(typeof res.body.uptime).toBe("number");
      expect(res.body.version).toBe("2.4.0");
      expect(typeof res.body.timestamp).toBe("number");
    });
  });

  // 4. Amazon Autocomplete Proxy Resilience
  describe("Amazon Autocomplete Edge Proxy", () => {
    it("gracefully handles empty query parameters", async () => {
      const res = await request(app).get("/api/amazon-autocomplete?q=");
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(false);
      expect(res.body.suggestions).toEqual([]);
    });

    it("returns proper json structure for Amazon suggest queries", async () => {
      const res = await request(app).get("/api/amazon-autocomplete?q=silicone&marketplace=US");
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.suggestions)).toBe(true);
    }, 15000);
  });

});
