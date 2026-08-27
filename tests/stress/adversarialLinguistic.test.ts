import { describe, it, expect } from "vitest";
import { evaluateLinguisticValidity, analyzeBlueOceanKeyword, getOfflineAutocompleteSuggestions } from "../../src/services/blueOceanMethodEngine";
import { isInvalidOrGibberish, sanitizeDisplayText } from "../../src/utils/sanitizeText";
import { extractIntentTokens, classifyListingIntent } from "../../src/services/transformersIntentEngine";
import { evaluatePathBRegulatoryGate } from "../../src/services/dataSanitizer";

describe("Adversarial Inputs & Linguistic Stress Testing", () => {
  describe("High-Entropy & Malicious Strings", () => {
    it("should flag keyboard smash queries as invalid/gibberish", () => {
      const smashes = ["asdfghjk qwerty", "bbbrrrberin 99999", "zxcvbnm", "bcdfghjklmnp"];

      for (const smash of smashes) {
        const ling = evaluateLinguisticValidity(smash);
        expect(ling.isValid).toBe(false);
        expect(isInvalidOrGibberish(smash)).toBe(true);
      }
    });

    it("should reject synthetic BFS permutations for offline suggestions", () => {
      const suggestions = getOfflineAutocompleteSuggestions("asdfghjk");
      expect(suggestions).toEqual([]);
    });

    it("should neutralize SQL and XSS injection vectors without crashing", () => {
      const xssVector = "<script>alert(1)</script>";
      const sqlVector = "' OR 1=1 --";

      const sanitizedXss = sanitizeDisplayText(xssVector);
      expect(sanitizedXss).not.toContain("<script>");
      expect(sanitizedXss).toBe("alert(1)");

      const sanitizedSql = sanitizeDisplayText(sqlVector);
      expect(sanitizedSql).toBe("' OR 1=1 --");

      // Verify pipeline execution under injection attacks
      expect(() => analyzeBlueOceanKeyword(xssVector)).not.toThrow();
      expect(() => analyzeBlueOceanKeyword(sqlVector)).not.toThrow();
      expect(() => evaluatePathBRegulatoryGate(xssVector)).not.toThrow();
      expect(() => classifyListingIntent(xssVector, "berberine powder")).not.toThrow();
    });

    it("should handle excessive whitespace, symbols, and non-printable characters gracefully", () => {
      const messy = "   \t\n  berberine   \r  powder  !@#$%^&*()  ";
      const sanitized = sanitizeDisplayText(messy);
      expect(sanitized).toBe("berberine powder !@#$%^&*()");

      const tokens = extractIntentTokens(messy);
      expect(tokens.formFactor).toBe("powder");
      expect(tokens.coreNoun).toBe("berberine");
    });
  });

  describe("Boundary Typo Tolerance & Token Extraction", () => {
    it("should handle mixed casing and whitespace normalization cleanly", () => {
      const query = "  oRGaNiC   TuRMeRiC   PoWDeR  ";
      const tokens = extractIntentTokens(query);
      expect(tokens.formFactor).toBe("powder");
      expect(tokens.attributes).toContain("organic");
    });

    it("should extract core nouns and form factors for compound forms", () => {
      const query = "single serve stickpacks";
      const tokens = extractIntentTokens(query);
      expect(tokens.coreNoun).toBeTruthy();
    });

    it("should discard terms with edit distance > 2 / gibberish lack of vowels", () => {
      const invalidTerm = "brbrn";
      const ling = evaluateLinguisticValidity(invalidTerm);
      expect(ling.isValid).toBe(false);
      expect(isInvalidOrGibberish(invalidTerm)).toBe(true);
    });
  });
});
