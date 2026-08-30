import { describe, it, expect } from "vitest";
import fs from "fs";

describe("EvidenceLedgerModal Accessibility Audit", () => {
  it("should contain aria-label='Close modal' on the icon-only header close button", () => {
    const modalContent = fs.readFileSync("src/components/EvidenceLedgerModal.tsx", "utf-8");

    expect(modalContent).toContain('aria-label="Close modal"');
  });
});
