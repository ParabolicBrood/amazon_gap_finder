import { describe, it, expect } from "vitest";
import fs from "fs";

describe("Executive Decision Bento Grid & DataModeBanner Accessibility & UX", () => {
  it("ExecutiveDecisionBentoGrid should contain tablist, tab roles, aria-selected, and focus ring styling on PPC risk scenario controls", () => {
    const componentContent = fs.readFileSync("src/components/ExecutiveDecisionBentoGrid.tsx", "utf-8");

    expect(componentContent).toContain('role="tablist"');
    expect(componentContent).toContain('aria-label="PPC Risk Scenario"');
    expect(componentContent).toContain('role="tab"');
    expect(componentContent).toContain('aria-selected={econScenario === "conservative"}');
    expect(componentContent).toContain('aria-selected={econScenario === "base"}');
    expect(componentContent).toContain('aria-selected={econScenario === "optimistic"}');
    expect(componentContent).toContain("focus-visible:ring-2");
    expect(componentContent).toContain("focus-visible:outline-none");
  });

  it("ExecutiveDecisionBentoGrid buttons should feature type='button', explicit aria-labels, and focus-visible indicators", () => {
    const componentContent = fs.readFileSync("src/components/ExecutiveDecisionBentoGrid.tsx", "utf-8");

    expect(componentContent).toContain('type="button"');
    expect(componentContent).toContain('aria-label="Inspect SERP matches and title gaps"');
    expect(componentContent).toContain('aria-label="View Amazon fee breakdown"');
    expect(componentContent).toContain('aria-label="View top competitor moat and review density"');
    expect(componentContent).toContain('aria-label="Generate action report"');
    expect(componentContent).toContain('aria-label="Start validation workflow"');
    expect(componentContent).toContain("focus-visible:ring-2");
  });

  it("DataModeBanner import button should feature type='button', aria-label, and focus ring styling", () => {
    const componentContent = fs.readFileSync("src/components/DataModeBanner.tsx", "utf-8");

    expect(componentContent).toContain('type="button"');
    expect(componentContent).toContain('aria-label="Import real data feed"');
    expect(componentContent).toContain("focus-visible:ring-2");
    expect(componentContent).toContain("focus-visible:ring-amber-400");
    expect(componentContent).toContain("focus-visible:outline-none");
  });
});
