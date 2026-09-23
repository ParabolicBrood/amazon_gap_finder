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

  it("should link filter labels with explicit htmlFor pairings and descriptive aria-labels", () => {
    const componentContent = fs.readFileSync("src/components/NicheFilterBar.tsx", "utf-8");

    expect(componentContent).toContain('htmlFor="filter-gap-type"');
    expect(componentContent).toContain('htmlFor="filter-competition"');
    expect(componentContent).toContain('htmlFor="filter-margin"');
    expect(componentContent).toContain('htmlFor="filter-volume"');
    expect(componentContent).toContain('htmlFor="filter-min-revenue"');
    expect(componentContent).toContain('htmlFor="filter-difficulty"');
    expect(componentContent).toContain('htmlFor="filter-reviews"');
    expect(componentContent).toContain('htmlFor="filter-sort-by"');

    expect(componentContent).toContain('role="group" aria-label="Filter by category"');
    expect(componentContent).toContain('aria-label="Reset all filters"');
    expect(componentContent).toContain('aria-label="Open custom AI discovery scanner"');
  });
});
