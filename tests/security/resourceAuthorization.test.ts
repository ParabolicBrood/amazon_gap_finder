import { describe, it, expect, beforeEach } from "vitest";
import request from "supertest";
import { createExpressApp, userRequestTrackers } from "../../server";

describe("Resource-Level Authorization Security Tests", () => {
  const app = createExpressApp();

  beforeEach(() => {
    userRequestTrackers.clear();
  });

  it("allows scan-niche requests without explicit workspaceId in personal/default context", async () => {
    const res = await request(app)
      .post("/api/scan-niche")
      .set("Content-Type", "application/json")
      .send({ query: "organic tea", category: "Grocery" });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it("allows requests when user is a valid member of the requested workspace", async () => {
    const res = await request(app)
      .post("/api/scan-niche")
      .set("Content-Type", "application/json")
      .set("X-Test-User-Id", "user-local-owner")
      .send({
        query: "organic tea",
        category: "Grocery",
        workspaceId: "ws-default-1"
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  it("rejects scan-niche requests with 403 Forbidden when user is not a member of the workspace", async () => {
    const res = await request(app)
      .post("/api/scan-niche")
      .set("Content-Type", "application/json")
      .set("X-Test-User-Id", "unauthorized-user-456")
      .send({
        query: "organic tea",
        category: "Grocery",
        workspaceId: "ws-default-1"
      });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toContain("User is not authorized to access or perform operations in the specified workspace");
  });

  it("rejects requests for non-existent or foreign workspaceId with 403 Forbidden", async () => {
    const res = await request(app)
      .post("/api/scan-niche")
      .set("Content-Type", "application/json")
      .set("X-Test-User-Id", "user-local-owner")
      .send({
        query: "organic tea",
        category: "Grocery",
        workspaceId: "ws-foreign-tenant-999"
      });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toContain("Forbidden");
  });

  it("enforces workspace authorization on audit-competitor endpoint", async () => {
    const res = await request(app)
      .post("/api/audit-competitor")
      .set("Content-Type", "application/json")
      .set("X-Test-User-Id", "unauthorized-user-456")
      .send({
        asinOrTitle: "B00TESTASIN",
        category: "Grocery",
        workspaceId: "ws-default-1"
      });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it("enforces workspace authorization on mine-reviews endpoint", async () => {
    const res = await request(app)
      .post("/api/mine-reviews")
      .set("Content-Type", "application/json")
      .set("X-Test-User-Id", "unauthorized-user-456")
      .send({
        targetProductOrAsin: "B00TESTASIN",
        category: "Grocery",
        workspaceId: "ws-default-1"
      });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it("enforces workspace authorization on generate-listing endpoint", async () => {
    const res = await request(app)
      .post("/api/generate-listing")
      .set("Content-Type", "application/json")
      .set("X-Test-User-Id", "unauthorized-user-456")
      .send({
        productTitle: "Test Title",
        workspaceId: "ws-default-1"
      });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it("enforces workspace authorization when workspaceId is provided via X-Workspace-Id header", async () => {
    const res = await request(app)
      .post("/api/scan-niche")
      .set("Content-Type", "application/json")
      .set("X-Test-User-Id", "unauthorized-user-456")
      .set("X-Workspace-Id", "ws-default-1")
      .send({
        query: "organic tea",
        category: "Grocery"
      });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error).toContain("Forbidden");
  });
});
