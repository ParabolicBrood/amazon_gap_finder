// tests/unit/fbaStandaloneCalculatorAccessibility.test.ts
import { describe, it, expect } from "vitest";
import fs from "fs";

describe("FBAStandaloneCalculator Accessibility & Micro-UX Audit", () => {
  it("should enforce role='tablist', role='tab', aria-selected, and focus ring attributes on scenario tab selectors", () => {
    const content = fs.readFileSync("src/components/FBAStandaloneCalculator.tsx", "utf-8");

    expect(content).toContain('role="tablist"');
    expect(content).toContain('aria-label="Profit scenario selector"');
    expect(content).toContain('role="tab"');
    expect(content).toContain("aria-selected={isActive}");
    expect(content).toContain("focus-visible:ring-2");
    expect(content).toContain("focus-visible:ring-indigo-500");
  });

  it("should enforce explicit htmlFor and id pairings on model inputs", () => {
    const content = fs.readFileSync("src/components/FBAStandaloneCalculator.tsx", "utf-8");

    const inputIds = [
      "fba-retail-price",
      "fba-discount-pct",
      "fba-cogs-fob",
      "fba-defect-scrap-pct",
      "fba-packaging-cost",
      "fba-prep-fee",
      "fba-weight-lbs",
      "fba-freight-rate",
      "fba-duty-tariff-pct",
      "fba-length-in",
      "fba-width-in",
      "fba-height-in",
      "fba-target-cpc",
      "fba-conversion-rate-pct",
      "fba-monthly-volume",
      "fba-initial-order-qty"
    ];

    inputIds.forEach(id => {
      expect(content).toContain(`htmlFor="${id}"`);
      expect(content).toContain(`id="${id}"`);
    });
  });

  it("should include explicit type='button', focus rings, and aria-labels on action controls", () => {
    const content = fs.readFileSync("src/components/FBAStandaloneCalculator.tsx", "utf-8");

    expect(content).toContain('type="button"');
    expect(content).toContain('aria-label="Reset unit economics model assumptions to default values"');
    expect(content).toContain("focus-visible:ring-2");
    expect(content).toContain("focus-visible:ring-indigo-500");
  });
});
