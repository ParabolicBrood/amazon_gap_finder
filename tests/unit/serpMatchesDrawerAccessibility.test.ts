import { describe, it, expect } from "vitest";
import fs from "fs";

describe("SerpMatchesDrawer & SlideOverDrawer Accessibility Audit", () => {
  it("should contain ARIA tablist and tab roles for listing match type filter", () => {
    const componentContent = fs.readFileSync("src/components/drawers/SerpMatchesDrawer.tsx", "utf-8");

    expect(componentContent).toContain('role="tablist"');
    expect(componentContent).toContain('aria-label="Filter listings by match type"');
    expect(componentContent).toContain('role="tab"');
    expect(componentContent).toContain("aria-selected=");
    expect(componentContent).toContain('type="button"');
  });

  it("should enforce keyboard focus-visible styling on filter tab controls", () => {
    const componentContent = fs.readFileSync("src/components/drawers/SerpMatchesDrawer.tsx", "utf-8");

    expect(componentContent).toContain("focus-visible:ring-2");
    expect(componentContent).toContain("focus-visible:ring-indigo-500");
  });

  it("should enforce explicit button type and keyboard focus-visible styling on SlideOverDrawer close button", () => {
    const componentContent = fs.readFileSync("src/components/common/SlideOverDrawer.tsx", "utf-8");

    expect(componentContent).toContain('type="button"');
    expect(componentContent).toContain('aria-label="Close drawer"');
    expect(componentContent).toContain("focus-visible:ring-2");
    expect(componentContent).toContain("focus-visible:ring-indigo-500");
  });
});
