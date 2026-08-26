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

  describe("Webhook Security & Authentication Tests", () => {
    it("rejects unauthenticated requests to POST /api/webhooks with 401 Unauthorized", async () => {
      const res = await request(app)
        .post("/api/webhooks")
        .set("Content-Type", "application/json")
        .send({
          name: "Unauthorized Slack Webhook",
          url: "https://hooks.slack.com/services/T000/B000/XXXX",
          platform: "slack"
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error).toContain("Authentication required");
    });

    it("rejects invalid payload to POST /api/webhooks with 400 Bad Request", async () => {
      const res = await request(app)
        .post("/api/webhooks")
        .set("x-test-auth", "authenticated")
        .set("Content-Type", "application/json")
        .send({
          name: "Bad Webhook",
          url: "not-a-valid-url"
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error).toBe("Invalid request payload");
    });

    it("allows authenticated user to create a webhook endpoint (201 Created)", async () => {
      const res = await request(app)
        .post("/api/webhooks")
        .set("x-test-auth", "authenticated")
        .set("x-user-id", "user-sec-123")
        .set("Content-Type", "application/json")
        .send({
          name: "Secure Slack Webhook Alert",
          url: "https://hooks.slack.com/services/T00000000/B00000000/XXXXXXXXXXXXXXXXXXXXXXXX",
          platform: "slack",
          events: {
            blueOceanGapFound: true,
            autoPilotPrimeGap: true,
            xrayHighRevenueOpportunity: false,
            stockoutRiskAlert: false
          }
        });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toBeDefined();
      expect(res.body.data.id).toBeDefined();
      expect(res.body.data.name).toBe("Secure Slack Webhook Alert");
      expect(res.body.data.platform).toBe("slack");
    });
  });
});
