import { describe, it, expect } from "vitest";
import fs from "fs";

describe("UnitEconomicsCalculator Accessibility & Micro-UX Audit", () => {
  it("should enforce htmlFor and id pairings on all slider inputs", () => {
    const componentContent = fs.readFileSync("src/components/UnitEconomicsCalculator.tsx", "utf-8");

    expect(componentContent).toContain('htmlFor="unit-econ-selling-price"');
    expect(componentContent).toContain('id="unit-econ-selling-price"');

    expect(componentContent).toContain('htmlFor="unit-econ-landed-cogs"');
    expect(componentContent).toContain('id="unit-econ-landed-cogs"');

    expect(componentContent).toContain('htmlFor="unit-econ-order-qty"');
    expect(componentContent).toContain('id="unit-econ-order-qty"');

    expect(componentContent).toContain('htmlFor="unit-econ-target-cpc"');
    expect(componentContent).toContain('id="unit-econ-target-cpc"');

    expect(componentContent).toContain('htmlFor="unit-econ-expected-cvr"');
    expect(componentContent).toContain('id="unit-econ-expected-cvr"');

    expect(componentContent).toContain('htmlFor="unit-econ-ppc-budget"');
    expect(componentContent).toContain('id="unit-econ-ppc-budget"');
  });

  it("should annotate all range inputs with full ARIA attributes", () => {
    const componentContent = fs.readFileSync("src/components/UnitEconomicsCalculator.tsx", "utf-8");

    expect(componentContent).toContain('aria-label="Selling Price (ASP)"');
    expect(componentContent).toContain('aria-label="Landed COGS"');
    expect(componentContent).toContain('aria-label="Order Quantity"');
    expect(componentContent).toContain('aria-label="Target PPC CPC"');
    expect(componentContent).toContain('aria-label="Expected Conversion Rate"');
    expect(componentContent).toContain('aria-label="PPC Daily Budget"');

    expect(componentContent).toContain("aria-valuenow=");
    expect(componentContent).toContain("aria-valuemin=");
    expect(componentContent).toContain("aria-valuemax=");
    expect(componentContent).toContain("aria-valuetext=");
  });

  it("should enforce visible keyboard focus styling across interactive slider controls", () => {
    const componentContent = fs.readFileSync("src/components/UnitEconomicsCalculator.tsx", "utf-8");

    expect(componentContent).toContain("focus-visible:ring-2");
    expect(componentContent).toContain("focus-visible:outline-none");
  });
});
