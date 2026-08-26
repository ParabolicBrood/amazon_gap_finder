import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { createExpressApp } from "../../server";

describe("POST /api/monitors authentication tests", () => {
  let app: any;

  beforeEach(() => {
    app = createExpressApp();
  });

  it("should reject unauthenticated POST /api/monitors request with 401 Unauthorized", async () => {
    const response = await request(app)
      .post("/api/monitors")
      .send({
        name: "Test Monitor Unauthenticated",
        targetValue: "stainless steel water bottle",
        targetType: "keyword",
        marketplace: "US"
      });

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.error).toContain("Unauthorized");
  });

  it("should reject unauthenticated GET /api/monitors request with 401 Unauthorized", async () => {
    const response = await request(app).get("/api/monitors");

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    expect(response.body.error).toContain("Unauthorized");
  });

  it("should accept authenticated POST /api/monitors request with Bearer token or x-user-id header", async () => {
    const response = await request(app)
      .post("/api/monitors")
      .set("x-user-id", "usr-test-123")
      .send({
        name: "Test Authenticated Monitor",
        targetValue: "silicone stretch lids",
        targetType: "keyword",
        marketplace: "US"
      });

    expect(response.status).toBe(201);
    expect(response.body.success).toBe(true);
    expect(response.body.monitor).toBeDefined();
    expect(response.body.monitor.name).toBe("Test Authenticated Monitor");
    expect(response.body.monitor.targetValue).toBe("silicone stretch lids");
  });

  it("should accept authenticated GET /api/monitors request with Bearer token or x-user-id header", async () => {
    const response = await request(app)
      .get("/api/monitors")
      .set("x-user-id", "usr-test-123");

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(Array.isArray(response.body.monitors)).toBe(true);
  });
});
