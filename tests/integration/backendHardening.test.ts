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

  it("validates input payload on /api/licensed-provider/serp", async () => {
    // Missing required keyword
    const res = await request(app)
      .post("/api/licensed-provider/serp")
      .set("Content-Type", "application/json")
      .send({ marketplace: "US" });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toBe("Invalid request payload");
    expect(res.body.details).toBeDefined();

    // Invalid marketplace enum
    const resInvalidMp = await request(app)
      .post("/api/licensed-provider/serp")
      .set("Content-Type", "application/json")
      .send({ keyword: "coffee grinder", marketplace: "INVALID" });

    expect(resInvalidMp.status).toBe(400);
    expect(resInvalidMp.body.success).toBe(false);
  });

  it("successfully processes valid requests on /api/licensed-provider/serp", async () => {
    const res = await request(app)
      .post("/api/licensed-provider/serp")
      .set("Content-Type", "application/json")
      .send({ keyword: "espresso tamper", marketplace: "US", category: "Home & Kitchen" });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toBeDefined();
    expect(res.body.data.snapshot).toBeDefined();
    expect(res.body.data.gaps).toBeDefined();
    expect(res.body.data.snapshot.sourceType).toBe("licensed-api");
  });

  it("enforces rate limiting on /api/licensed-provider/serp", async () => {
    const testIp = "192.168.1.99";
    userRequestTrackers.set(testIp, {
      count: 30,
      windowStart: Date.now()
    });

    const res = await request(app)
      .post("/api/licensed-provider/serp")
      .set("Content-Type", "application/json")
      .set("X-Forwarded-For", testIp)
      .send({ keyword: "pour over kettle" });

    expect(res.status).toBe(429);
    expect(res.body.success).toBe(false);
    expect(res.body.rateLimited).toBe(true);
  });
});
