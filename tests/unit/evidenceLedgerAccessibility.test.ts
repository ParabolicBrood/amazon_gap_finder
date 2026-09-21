import { describe, it, expect } from "vitest";
import fs from "fs";

describe("EvidenceLedgerModal Accessibility Audit", () => {
  it("should contain aria-label='Close modal' on the icon-only header close button", () => {
    const modalContent = fs.readFileSync("src/components/EvidenceLedgerModal.tsx", "utf-8");

    expect(modalContent).toContain('aria-label="Close modal"');
  });

  it("should contain proper dialog, tablist, tab, and tabpanel ARIA roles and focus rings", () => {
    const modalContent = fs.readFileSync("src/components/EvidenceLedgerModal.tsx", "utf-8");

    expect(modalContent).toContain('role="dialog"');
    expect(modalContent).toContain('aria-modal="true"');
    expect(modalContent).toContain('aria-labelledby="evidence-ledger-title"');
    expect(modalContent).toContain('role="tablist"');
    expect(modalContent).toContain('role="tab"');
    expect(modalContent).toContain('role="tabpanel"');
    expect(modalContent).toContain('focus-visible:ring-2 focus-visible:ring-amber-500');
  });

  it("should support keyboard Escape key dismissal and explicit type='button' attributes", () => {
    const modalContent = fs.readFileSync("src/components/EvidenceLedgerModal.tsx", "utf-8");

    expect(modalContent).toContain('e.key === "Escape"');
    expect(modalContent).toContain('type="button"');
  });
});
