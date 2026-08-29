import { describe, it, expect } from "vitest";
import fs from "fs";

describe("UsageProgress Component Accessibility Audit", () => {
  it("should contain ARIA progressbar attributes for screen readers", () => {
    const usageProgressContent = fs.readFileSync("src/components/UsageProgress.tsx", "utf-8");

    expect(usageProgressContent).toContain('role="progressbar"');
    expect(usageProgressContent).toContain('aria-label="Daily scan quota used"');
    expect(usageProgressContent).toContain("aria-valuenow=");
    expect(usageProgressContent).toContain("aria-valuemin=");
    expect(usageProgressContent).toContain("aria-valuemax=");
    expect(usageProgressContent).toContain("aria-valuetext=");
  });

  it("should provide an accessible label and focus visible styling on the Upgrade button", () => {
    const usageProgressContent = fs.readFileSync("src/components/UsageProgress.tsx", "utf-8");

    expect(usageProgressContent).toContain('aria-label="Upgrade to Pro for unlimited scans"');
    expect(usageProgressContent).toContain("focus-visible:ring-2");
    expect(usageProgressContent).toContain("focus-visible:ring-purple-500");
  });
});
