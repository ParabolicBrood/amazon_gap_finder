import { describe, it, expect } from "vitest";
import fs from "fs";

describe("EconomicsDrawer Component Accessibility Audit", () => {
  it("should contain ARIA tablist and tab roles for scenario selection", () => {
    const componentContent = fs.readFileSync("src/components/drawers/EconomicsDrawer.tsx", "utf-8");

    expect(componentContent).toContain('role="tablist"');
    expect(componentContent).toContain('aria-label="Unit Econ Modeling Scenarios"');
    expect(componentContent).toContain('role="tab"');
    expect(componentContent).toContain("aria-selected=");
  });

  it("should provide explicit aria labels and value descriptions on range sliders", () => {
    const componentContent = fs.readFileSync("src/components/drawers/EconomicsDrawer.tsx", "utf-8");

    expect(componentContent).toContain('aria-label="Retail Selling Price"');
    expect(componentContent).toContain('aria-label="Supplier FOB Unit Cost"');
    expect(componentContent).toContain('aria-label="TACoS Ad Buffer per Unit"');
    expect(componentContent).toContain("aria-valuenow=");
    expect(componentContent).toContain("aria-valuetext=");
  });

  it("should enforce focus-visible styling and type attributes on reset and scenario buttons", () => {
    const componentContent = fs.readFileSync("src/components/drawers/EconomicsDrawer.tsx", "utf-8");

    expect(componentContent).toContain('type="button"');
    expect(componentContent).toContain('aria-label="Reset unit economics inputs"');
    expect(componentContent).toContain("focus-visible:ring-2");
    expect(componentContent).toContain("focus-visible:ring-indigo-500");
  });
});
