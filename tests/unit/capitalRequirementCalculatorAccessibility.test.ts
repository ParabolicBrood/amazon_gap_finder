import { describe, it, expect } from "vitest";
import fs from "fs";

describe("CapitalRequirementCalculator Accessibility & Micro-UX Audit", () => {
  it("should enforce htmlFor and id pairings on all input fields", () => {
    const componentContent = fs.readFileSync("src/components/CapitalRequirementCalculator.tsx", "utf-8");

    expect(componentContent).toContain('htmlFor="cap-req-unit-cogs"');
    expect(componentContent).toContain('id="cap-req-unit-cogs"');

    expect(componentContent).toContain('htmlFor="cap-req-target-price"');
    expect(componentContent).toContain('id="cap-req-target-price"');

    expect(componentContent).toContain('htmlFor="cap-req-ppc-budget"');
    expect(componentContent).toContain('id="cap-req-ppc-budget"');
  });

  it("should annotate all input fields with explicit ARIA labels", () => {
    const componentContent = fs.readFileSync("src/components/CapitalRequirementCalculator.tsx", "utf-8");

    expect(componentContent).toContain('aria-label="Unit Landed COGS ($)"');
    expect(componentContent).toContain('aria-label="Target Selling Price ($)"');
    expect(componentContent).toContain('aria-label="Launch PPC Daily Budget ($)"');
  });

  it("should enforce visible keyboard focus styling across interactive input controls", () => {
    const componentContent = fs.readFileSync("src/components/CapitalRequirementCalculator.tsx", "utf-8");

    expect(componentContent).toContain("focus-visible:ring-2");
    expect(componentContent).toContain("focus-visible:ring-amber-500");
    expect(componentContent).toContain("focus-visible:outline-none");
  });
});
