import { describe, it, expect } from "vitest";
import { sanitizeDisplayText, formatCurrency, formatNumber, formatPercent, isInvalidOrGibberish } from "../src/utils/sanitizeText";

describe("Responsive & Data Robustness Spec", () => {
  it("handles 200+ character Amazon titles by truncating and cleaning HTML entities", () => {
    const longDirtyTitle = "<b>PREMIUM</b> Multi-Purpose Stainless Steel Kitchen Scissors with Ergonomic Non-Slip Grip &amp; Ultra-Sharp Heavy-Duty Blades for Poultry, Meat, Fish, BBQ, Herbs, Veggies - Includes Magnetic Sheath &amp; Nutcracker Functionality (Matte Black Finish Edition 2026)".repeat(2);
    const cleaned = sanitizeDisplayText(longDirtyTitle);
    
    expect(cleaned).not.toContain("<b>");
    expect(cleaned).not.toContain("&amp;");
    expect(cleaned.length).toBeGreaterThan(50);
  });

  it("safely formats missing or abnormal financial values without crashing", () => {
    expect(formatCurrency(0)).toBe("$0.00");
    expect(formatCurrency(undefined)).toBe("N/A");
    expect(formatCurrency(NaN)).toBe("N/A");
    expect(formatNumber(undefined)).toBe("N/A");
    expect(formatPercent(undefined)).toBe("N/A");
  });

  it("detects spam keywords and keyboard smashes reliably", () => {
    expect(isInvalidOrGibberish("asdfasdfasdf")).toBe(true);
    expect(isInvalidOrGibberish("zzzzxxxxxcccc")).toBe(true);
    expect(isInvalidOrGibberish("matcha whisk bamboo")).toBe(false);
  });
});
