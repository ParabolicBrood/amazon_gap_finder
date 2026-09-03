import { describe, it, expect } from "vitest";
import fs from "fs";

describe("NicheFilterBar Accessibility & UX", () => {
  it("should contain aria-pressed attributes for Quick Wins toggle and category buttons", () => {
    const componentContent = fs.readFileSync("src/components/NicheFilterBar.tsx", "utf-8");

    expect(componentContent).toContain('aria-pressed={Boolean(filters.quickWinsOnly)}');
    expect(componentContent).toContain('aria-pressed={filters.category === cat}');
  });

  it("should provide focus visible ring styling across interactive buttons", () => {
    const componentContent = fs.readFileSync("src/components/NicheFilterBar.tsx", "utf-8");

    expect(componentContent).toContain("focus-visible:ring-2");
    expect(componentContent).toContain("focus-visible:ring-amber-500");
    expect(componentContent).toContain("focus-visible:ring-indigo-500");
    expect(componentContent).toContain("focus-visible:outline-none");
  });
});
