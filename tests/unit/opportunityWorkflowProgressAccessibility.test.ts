import { describe, it, expect } from "vitest";
import fs from "fs";

describe("OpportunityWorkflowProgress Accessibility & UX Audit", () => {
  it("should contain ARIA region landmark and descriptive aria-label on the root container", () => {
    const fileContent = fs.readFileSync("src/components/OpportunityWorkflowProgress.tsx", "utf-8");

    expect(fileContent).toContain('role="region"');
    expect(fileContent).toContain('aria-label="Opportunity workflow stage navigation"');
  });

  it("should enforce explicit button type, aria-current step, and focus visible ring styling", () => {
    const fileContent = fs.readFileSync("src/components/OpportunityWorkflowProgress.tsx", "utf-8");

    expect(fileContent).toContain('type="button"');
    expect(fileContent).toContain("aria-current={isCurrent ? 'step' : undefined}");
    expect(fileContent).toContain("focus-visible:ring-2");
    expect(fileContent).toContain("focus-visible:ring-amber-400");
    expect(fileContent).toContain('aria-hidden="true"');
  });
});
