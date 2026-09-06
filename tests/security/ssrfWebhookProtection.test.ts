import { describe, it, expect } from "vitest";
import { dispatchWebhook } from "../../src/services/webhookService";
import { WebhookEndpoint } from "../../src/types";

describe("Webhook SSRF Protection Unit Tests", () => {
  const baseEndpoint: WebhookEndpoint = {
    id: "wh-test-ssrf",
    name: "SSRF Security Test Endpoint",
    url: "",
    platform: "custom",
    enabled: true,
    events: {
      blueOceanGapFound: true,
      autoPilotPrimeGap: true,
      xrayHighRevenueOpportunity: false,
      stockoutRiskAlert: false,
    },
    minViabilityThreshold: 70,
    minGapThreshold: 70,
    minVolumeThreshold: 1000,
    createdAt: Date.now(),
  };

  const sampleData = {
    keyword: "organic berberine 1200mg",
    viabilityScore: 88,
    notInTitlePercent: 82,
    estimatedMonthlySearches: 4500,
  };

  it("blocks non-HTTP/HTTPS protocols like file:// and ftp://", async () => {
    const fileEndpoint = { ...baseEndpoint, url: "file:///etc/passwd" };
    const log1 = await dispatchWebhook(fileEndpoint, "TEST_EVENT", sampleData);
    expect(log1.status).toBe("failed");
    expect(log1.errorMessage).toContain("SSRF_RESTRICTION");
    expect(log1.errorMessage).toContain("Only HTTP and HTTPS protocols are allowed");

    const ftpEndpoint = { ...baseEndpoint, url: "ftp://attacker.com/payload" };
    const log2 = await dispatchWebhook(ftpEndpoint, "TEST_EVENT", sampleData);
    expect(log2.status).toBe("failed");
    expect(log2.errorMessage).toContain("SSRF_RESTRICTION");
    expect(log2.errorMessage).toContain("Only HTTP and HTTPS protocols are allowed");
  });

  it("blocks IPv6 loopback addresses with brackets [::1]", async () => {
    const ipv6LoopbackEndpoint = { ...baseEndpoint, url: "http://[::1]/webhook" };
    const log = await dispatchWebhook(ipv6LoopbackEndpoint, "TEST_EVENT", sampleData);
    expect(log.status).toBe("failed");
    expect(log.errorMessage).toContain("SSRF_RESTRICTION");
    expect(log.errorMessage).toContain("internal/loopback network addresses is restricted");
  });

  it("blocks IPv4-mapped IPv6 loopback addresses [::ffff:127.0.0.1]", async () => {
    const ipv4MappedEndpoint = { ...baseEndpoint, url: "http://[::ffff:127.0.0.1]/webhook" };
    const log = await dispatchWebhook(ipv4MappedEndpoint, "TEST_EVENT", sampleData);
    expect(log.status).toBe("failed");
    expect(log.errorMessage).toContain("SSRF_RESTRICTION");
    expect(log.errorMessage).toContain("internal/loopback network addresses is restricted");
  });

  it("blocks cloud metadata service IP (169.254.169.254)", async () => {
    const metadataEndpoint = { ...baseEndpoint, url: "http://169.254.169.254/latest/meta-data/" };
    const log = await dispatchWebhook(metadataEndpoint, "TEST_EVENT", sampleData);
    expect(log.status).toBe("failed");
    expect(log.errorMessage).toContain("SSRF_RESTRICTION");
    expect(log.errorMessage).toContain("internal/loopback network addresses is restricted");
  });

  it("blocks private IPv4 subnet addresses (10.0.0.1, 192.168.1.1, 172.16.0.1)", async () => {
    const private10 = { ...baseEndpoint, url: "http://10.0.0.1/webhook" };
    const log1 = await dispatchWebhook(private10, "TEST_EVENT", sampleData);
    expect(log1.status).toBe("failed");

    const private192 = { ...baseEndpoint, url: "http://192.168.1.1/webhook" };
    const log2 = await dispatchWebhook(private192, "TEST_EVENT", sampleData);
    expect(log2.status).toBe("failed");

    const private172 = { ...baseEndpoint, url: "http://172.16.0.1/webhook" };
    const log3 = await dispatchWebhook(private172, "TEST_EVENT", sampleData);
    expect(log3.status).toBe("failed");
  });

  it("blocks IPv6 link-local [fe80::1] and unique-local [fd00::1] subnet addresses", async () => {
    const linkLocal = { ...baseEndpoint, url: "http://[fe80::1]/webhook" };
    const log1 = await dispatchWebhook(linkLocal, "TEST_EVENT", sampleData);
    expect(log1.status).toBe("failed");
    expect(log1.errorMessage).toContain("SSRF_RESTRICTION");
    expect(log1.errorMessage).toContain("internal/loopback network addresses is restricted");

    const uniqueLocal = { ...baseEndpoint, url: "http://[fd00::1]/webhook" };
    const log2 = await dispatchWebhook(uniqueLocal, "TEST_EVENT", sampleData);
    expect(log2.status).toBe("failed");
    expect(log2.errorMessage).toContain("SSRF_RESTRICTION");
    expect(log2.errorMessage).toContain("internal/loopback network addresses is restricted");
  });
});
