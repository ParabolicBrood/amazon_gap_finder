/**
 * src/services/dataTruthValidator.ts
 * Runtime sanity validators that verify data truthfulness before metrics are rendered on screen.
 */

import { MetricProvenance, DataSourceClassification } from "../types/provenance.types";
import { checkProhibitedAuthorityClaims, normalizeSourceClassification } from "./provenanceEngine";

export interface ProvenanceValidationResult {
  isValid: boolean;
  errors: string[];
}

export interface AuthorityCheckResult {
  isCompliant: boolean;
  prohibitedClaimsFound: string[];
}

export interface TitleGapValidationResult {
  exactMatchPercent: number;
  normalizedMatchPercent: number;
  exactMatchesCount: number;
  normalizedMatchesCount: number;
  totalListingsCount: number;
}

export interface UnitEconomicsValidationResult {
  isValidMath: boolean;
  calculatedContributionProfit: number;
  statedContributionProfit: number;
  variance: number;
  launchReadyStatusAllowed: boolean;
  blockingReasons: string[];
}

const COMMON_STOP_WORDS = new Set([
  "a", "an", "and", "are", "as", "at", "be", "by", "for", "from",
  "has", "he", "in", "is", "it", "its", "of", "on", "that", "the",
  "to", "was", "were", "will", "with"
]);

/**
 * Validates that a metric object contains complete and valid provenance metadata.
 */
export function validateProvenanceMetadata(provenance: MetricProvenance | any): ProvenanceValidationResult {
  const errors: string[] = [];
  if (!provenance || typeof provenance !== "object") {
    return { isValid: false, errors: ["Missing provenance metadata object."] };
  }

  if (!provenance.sourceName || typeof provenance.sourceName !== "string") {
    errors.push("Missing or invalid sourceName.");
  }

  if (typeof provenance.isObserved !== "boolean") {
    errors.push("Missing or non-boolean isObserved flag.");
  }

  if (typeof provenance.retrievedTimestamp !== "number" || isNaN(provenance.retrievedTimestamp) || provenance.retrievedTimestamp <= 0) {
    errors.push("Missing or invalid retrievedTimestamp.");
  }

  if (!provenance.classification) {
    errors.push("Missing DataSourceClassification.");
  }

  return {
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Verifies that non-observed data (demo-fixture, modeled-heuristic, manual-assumption)
 * does NOT contain authoritative/prohibited claims like "Verified", "Real-Time", or "Amazon Direct".
 */
export function assertNoProhibitedAuthorityClaims(text: string, classification: DataSourceClassification | string, isObserved: boolean): AuthorityCheckResult {
  const normClass = normalizeSourceClassification(classification);
  const prohibitedClaimsFound: string[] = [];

  // If data is observed (e.g. 1P report, licensed provider data), standard claims are acceptable.
  if (isObserved && normClass !== "demo-fixture" && normClass !== "modeled-heuristic") {
    return { isCompliant: true, prohibitedClaimsFound: [] };
  }

  const textLower = (text || "").toLowerCase();
  const prohibitedTerms = [
    "verified",
    "real-time",
    "realtime",
    "amazon direct",
    "verified amazon data",
    "official amazon data",
    "live marketplace data"
  ];

  for (const term of prohibitedTerms) {
    if (textLower.includes(term)) {
      prohibitedClaimsFound.push(term);
    }
  }

  return {
    isCompliant: prohibitedClaimsFound.length === 0,
    prohibitedClaimsFound
  };
}

/**
 * Normalizes title string by removing stop words, punctuation, and converting to lowercase token array.
 */
export function tokenizeAndNormalize(str: string): string[] {
  if (!str) return [];
  const clean = str.toLowerCase().replace(/[^a-z0-9\s]/g, " ");
  return clean
    .split(/\s+/)
    .filter(token => token.length > 0 && !COMMON_STOP_WORDS.has(token));
}

/**
 * Verifies exact match substring occurrences and normalized match (ignoring token order and stop words).
 */
export function calculateTitleGapScore(targetKeyword: string, productTitles: string[]): TitleGapValidationResult {
  if (!targetKeyword || !productTitles || productTitles.length === 0) {
    return {
      exactMatchPercent: 0,
      normalizedMatchPercent: 0,
      exactMatchesCount: 0,
      normalizedMatchesCount: 0,
      totalListingsCount: productTitles ? productTitles.length : 0
    };
  }

  const cleanKeyword = targetKeyword.toLowerCase().trim();
  const targetTokens = tokenizeAndNormalize(targetKeyword);

  let exactMatchesCount = 0;
  let normalizedMatchesCount = 0;

  for (const title of productTitles) {
    const cleanTitle = (title || "").toLowerCase();

    // Exact match check: true substring occurrence
    if (cleanTitle.includes(cleanKeyword)) {
      exactMatchesCount++;
    }

    // Normalized match check: all target tokens exist in title regardless of order or stop words
    if (targetTokens.length > 0) {
      const titleTokens = tokenizeAndNormalize(cleanTitle);
      const titleTokenSet = new Set(titleTokens);
      const allTokensPresent = targetTokens.every(token => titleTokenSet.has(token));
      if (allTokensPresent) {
        normalizedMatchesCount++;
      }
    }
  }

  const total = productTitles.length;
  return {
    exactMatchPercent: Math.round((exactMatchesCount / total) * 100),
    normalizedMatchPercent: Math.round((normalizedMatchesCount / total) * 100),
    exactMatchesCount,
    normalizedMatchesCount,
    totalListingsCount: total
  };
}

export interface UnitEconomicsInput {
  sellingPrice: number;
  fbaFees: number; // Fulfillment fee + storage
  referralFee: number;
  cogs: number;
  shipping: number;
  adSpend: number; // PPC cost per unit
  statedContributionProfit?: number;
  statedNetMarginPct?: number;
  isDemoData?: boolean;
  ipRiskFlagged?: boolean;
  complianceGatesComplete?: boolean;
}

/**
 * Enforces mathematical identity:
 * Contribution Profit = Selling Price - (FBA Fees + Referral Fee + COGS + Shipping + Ad Spend)
 * Also validates whether product is allowed to achieve "Launch Ready" status based on:
 * - Net margin >= 20%
 * - No IP/trademark risk flagged
 * - Compliance gates complete
 * - Non-demo verified source data
 */
export function validateUnitEconomicsMath(economics: UnitEconomicsInput): UnitEconomicsValidationResult {
  const {
    sellingPrice = 0,
    fbaFees = 0,
    referralFee = 0,
    cogs = 0,
    shipping = 0,
    adSpend = 0,
    statedContributionProfit,
    statedNetMarginPct,
    isDemoData = false,
    ipRiskFlagged = false,
    complianceGatesComplete = true
  } = economics;

  const calculatedContributionProfit = Number((sellingPrice - (fbaFees + referralFee + cogs + shipping + adSpend)).toFixed(2));
  const expectedStated = statedContributionProfit !== undefined ? statedContributionProfit : calculatedContributionProfit;

  const variance = Math.abs(calculatedContributionProfit - expectedStated);
  const isValidMath = variance <= 0.05; // allow sub-cent rounding tolerance

  const marginPct = sellingPrice > 0 ? (calculatedContributionProfit / sellingPrice) * 100 : 0;
  const effectiveMarginPct = statedNetMarginPct !== undefined ? statedNetMarginPct : marginPct;

  const blockingReasons: string[] = [];

  if (effectiveMarginPct < 20) {
    blockingReasons.push(`Net margin (${effectiveMarginPct.toFixed(1)}%) is under the 20% launch threshold.`);
  }

  if (ipRiskFlagged) {
    blockingReasons.push("Trademark or IP risk is uninspected or flagged.");
  }

  if (!complianceGatesComplete) {
    blockingReasons.push("Compliance gates are incomplete.");
  }

  if (isDemoData) {
    blockingReasons.push("Source data is unverified demo data.");
  }

  return {
    isValidMath,
    calculatedContributionProfit,
    statedContributionProfit: expectedStated,
    variance,
    launchReadyStatusAllowed: blockingReasons.length === 0,
    blockingReasons
  };
}
