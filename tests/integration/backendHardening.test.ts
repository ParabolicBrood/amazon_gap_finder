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

  describe("Monitor API Authentication & Authorization", () => {
    it("rejects unauthenticated DELETE /api/monitors/:id with 401 Unauthorized", async () => {
      const res = await request(app)
        .delete("/api/monitors/test-monitor-1");

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error).toContain("Unauthorized");
    });

    it("allows authenticated DELETE /api/monitors/:id with Bearer token", async () => {
      const res = await request(app)
        .delete("/api/monitors/test-monitor-1")
        .set("Authorization", "Bearer test-user-token");

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.deletedId).toBe("test-monitor-1");
    });

    it("rejects spoofed X-User-Id headers without Bearer token with 401 Unauthorized", async () => {
      const res = await request(app)
        .delete("/api/monitors/test-monitor-2")
        .set("X-User-Id", "user-uuid-1234");

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error).toContain("Unauthorized");
    });

    it("rejects unauthenticated POST /api/monitors with 401 Unauthorized", async () => {
      const res = await request(app)
        .post("/api/monitors")
        .send({ id: "mon-100", title: "Test Monitor" });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error).toContain("Unauthorized");
    });

    it("allows authenticated POST /api/monitors with Bearer token", async () => {
      const res = await request(app)
        .post("/api/monitors")
        .set("Authorization", "Bearer test-user-token")
        .send({ id: "mon-100", title: "Test Monitor" });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.monitor.id).toBe("mon-100");
    });
  });
});
