/**
 * src/services/dataSanitizer.ts
 * Centralized Data Sanitization, Evidence Tagging & Data Conflict Detection
 * Enforces realistic Amazon FBA financial boundaries, evidence provenance tagging, and source conflict resolution.
 */

export type EvidenceTagType = 'OBSERVED' | 'CALCULATED' | 'ESTIMATED' | 'ASSUMED';

export interface DataConflictResult {
  hasConflict: boolean;
  metricName: string;
  sourceA: { name: string; value: number };
  sourceB: { name: string; value: number };
  variancePct: number;
  explanation: string;
  recommendedValue: number;
  recommendedSource: string;
  formattedAlertText: string;
}

export interface FinancialSanityResult {
  clampedNetMarginPct: number;
  clampedRoiPct: number;
  isViable: boolean;
  viabilityStatus: 'Healthy' | 'Conservative' | 'High Risk / Unviable';
  reasons: string[];
}

export type PathClassification = 'Path B (Conventional Grocery/Hardware/Accessory)' | 'Path A (Dietary Supplement / FDA Gated)';

export interface RegulatoryGateResult {
  classification: PathClassification;
  isPurged: boolean;
  purgeReason?: string;
  isApprovedSafeFormat: boolean;
  approvedFormatType?: 'Single-Ingredient Culinary/Botanical Powder' | 'Non-Ingestible Hardware & Accessories' | 'Format Innovation Pivot';
}

const DIETARY_SUPPLEMENT_CLAIMS = [
  "cortisol", "blood sugar support", "weight loss", "anxiety relief", "liver detox",
  "fat burner", "hormone balance", "adrenal fatigue", "testosterone booster", "thyroid support",
  "anti-aging", "disease cure", "blood pressure"
];

const TRADEMARKED_BRANDS = [
  "liquid i.v.", "liquid iv", "bloom", "ghia", "alani nu", "stanley", "yeti",
  "hydroflask", "thermoflask", "owala", "ag1", "athletic greens", "vital proteins",
  "nutrafol", "rogaine"
];

const HAZARDOUS_GATED_ITEMS = [
  "aerosol", "aerosols", "lithium battery", "lithium ion", "glassware", "heavy glass",
  "fragile glass", "baby car seat", "car seat", "infant car seat", "flammable", "pesticide"
];

const SAFE_BOTANICAL_POWDERS = [
  "tea", "powder", "matcha", "turmeric", "cinnamon", "ginger", "cocoa", "paprika",
  "spice", "seasoning", "herbal tea", "culinary"
];

const SAFE_HARDWARE_ACCESSORIES = [
  "organizer", "rack", "holder", "dispenser", "tamper", "frother", "divider", "tray",
  "mount", "hook", "ramp", "perch", "feeder", "mat", "tool", "jig", "wristband"
];

/**
 * Path B Regulatory & Capital Protection Filter
 * Instantly purges dietary supplement health claims, trademarked brands, and hazardous gated items.
 */
export function evaluatePathBRegulatoryGate(text: string): RegulatoryGateResult {
  const clean = text.toLowerCase().trim();

  // Instant Kill Gate 1: Dietary supplement structure-function / medical claims
  for (const claim of DIETARY_SUPPLEMENT_CLAIMS) {
    if (clean.includes(claim)) {
      return {
        classification: 'Path A (Dietary Supplement / FDA Gated)',
        isPurged: true,
        purgeReason: `Instant Purge Gate: Contains FDA-gated dietary supplement claim "${claim}"`,
        isApprovedSafeFormat: false
      };
    }
  }

  // Instant Kill Gate 2: Trademarked brands
  for (const brand of TRADEMARKED_BRANDS) {
    if (clean.includes(brand)) {
      return {
        classification: 'Path B (Conventional Grocery/Hardware/Accessory)',
        isPurged: true,
        purgeReason: `Instant Purge Gate: Contains trademarked brand token "${brand}"`,
        isApprovedSafeFormat: false
      };
    }
  }

  // Instant Kill Gate 3: Hazardous / Gated physical items
  for (const haz of HAZARDOUS_GATED_ITEMS) {
    if (clean.includes(haz)) {
      return {
        classification: 'Path B (Conventional Grocery/Hardware/Accessory)',
        isPurged: true,
        purgeReason: `Instant Purge Gate: Contains hazardous or high-liability item "${haz}"`,
        isApprovedSafeFormat: false
      };
    }
  }

  // Check for general dietary supplement classification (Path A)
  if (clean.includes("supplement") || clean.includes("capsule") || clean.includes("gummy") || clean.includes("pill") || clean.includes("tincture")) {
    return {
      classification: 'Path A (Dietary Supplement / FDA Gated)',
      isPurged: true,
      purgeReason: `Instant Purge Gate: Classified as Path A Dietary Supplement format (capsule/gummy/pill/tincture)`,
      isApprovedSafeFormat: false
    };
  }

  // Evaluate Approved Safe Formats (Path B)
  let approvedFormatType: RegulatoryGateResult['approvedFormatType'] = undefined;
  let isApprovedSafeFormat = false;

  if (SAFE_BOTANICAL_POWDERS.some(p => clean.includes(p))) {
    isApprovedSafeFormat = true;
    approvedFormatType = 'Single-Ingredient Culinary/Botanical Powder';
  } else if (SAFE_HARDWARE_ACCESSORIES.some(h => clean.includes(h))) {
    isApprovedSafeFormat = true;
    approvedFormatType = 'Non-Ingestible Hardware & Accessories';
  } else if (clean.includes("stick pack") || clean.includes("travel pack") || clean.includes("single serve") || clean.includes("portable")) {
    isApprovedSafeFormat = true;
    approvedFormatType = 'Format Innovation Pivot';
  }

  return {
    classification: 'Path B (Conventional Grocery/Hardware/Accessory)',
    isPurged: false,
    isApprovedSafeFormat,
    approvedFormatType
  };
}

/**
 * Formats standardized evidence tag string:
 * [OBSERVED], [CALCULATED], [ESTIMATED], or [ASSUMED].
 */
export function formatEvidenceTag(type: EvidenceTagType): string {
  switch (type) {
    case 'OBSERVED':
      return '[OBSERVED]';
    case 'CALCULATED':
      return '[CALCULATED]';
    case 'ESTIMATED':
      return '[ESTIMATED]';
    case 'ASSUMED':
      return '[ASSUMED]';
  }
}

/**
 * Detects whether two metrics disagree by > 30% and outputs conflict resolution explanations.
 */
export function detectDataConflict(
  metricName: string,
  sourceA: { name: string; value: number },
  sourceB: { name: string; value: number },
  explanationOverride?: string
): DataConflictResult {
  const maxVal = Math.max(1, sourceA.value, sourceB.value);
  const diff = Math.abs(sourceA.value - sourceB.value);
  const variancePct = Math.round((diff / maxVal) * 100);

  const hasConflict = variancePct > 30;

  let explanation = explanationOverride || '';
  if (!explanation) {
    explanation = `${sourceA.name} (${sourceA.value.toLocaleString()}) and ${sourceB.name} (${sourceB.value.toLocaleString()}) differ by ${variancePct}%. ${sourceB.name} likely includes cross-category or substitute searches that landed on this query.`;
  }

  const recommendedSource = sourceA.value < sourceB.value ? sourceA.name : sourceB.name;
  const recommendedValue = Math.min(sourceA.value, sourceB.value);

  const formattedAlertText = `
🚨 DATA CONFLICT DETECTED: ${metricName.toUpperCase()}
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
${sourceA.name}: ${sourceA.value.toLocaleString()}
${sourceB.value.toLocaleString()} (${sourceB.name})
Variance: ${variancePct}%

Explanation:
${explanation}

Recommended Value: ${recommendedValue.toLocaleString()} (${recommendedSource})
`.trim();

  return {
    hasConflict,
    metricName,
    sourceA,
    sourceB,
    variancePct,
    explanation,
    recommendedValue,
    recommendedSource,
    formattedAlertText
  };
}

/**
 * Validates and clamps Net Margin & ROI to realistic e-commerce bounds.
 * Margin Realistic Band: 18% – 45%, Hard Ceiling: 55%.
 * ROI Realistic Band: 75% – 180%, Hard Plausibility Ceiling: 250%.
 */
export function sanitizeFinancialBounds(
  rawMarginPct: number,
  rawRoiPct: number,
  sellingPrice: number = 29.99,
  cogsFOB: number = 5.00
): FinancialSanityResult {
  const reasons: string[] = [];

  if (sellingPrice < 14.99) {
    reasons.push(`Selling price ($${sellingPrice.toFixed(2)}) is below standard private label threshold ($14.99), risking low net margin dollars.`);
  } else if (sellingPrice > 89.99) {
    reasons.push(`Selling price ($${sellingPrice.toFixed(2)}) exceeds typical parcel item price ceiling ($89.99).`);
  }

  const cogsRatio = sellingPrice > 0 ? (cogsFOB / sellingPrice) * 100 : 0;
  if (cogsRatio > 35) {
    reasons.push(`COGS represents ${cogsRatio.toFixed(1)}% of selling price (exceeds recommended 35% ceiling).`);
  }

  const clampedNetMarginPct = Math.max(-100, Math.min(55, rawMarginPct));
  if (rawMarginPct > 55) {
    reasons.push(`Unclamped net margin (${rawMarginPct.toFixed(1)}%) exceeded hard ceiling (55%) and was clamped to 55%.`);
  }

  const clampedRoiPct = Math.max(-100, Math.min(250, rawRoiPct));
  if (rawRoiPct > 250) {
    reasons.push(`Unclamped ROI (${rawRoiPct.toFixed(1)}%) exceeded plausibility ceiling (250%) and was clamped to 250%.`);
  }

  let viabilityStatus: 'Healthy' | 'Conservative' | 'High Risk / Unviable' = 'Healthy';
  if (clampedNetMarginPct < 18 || clampedNetMarginPct > 55) {
    viabilityStatus = 'High Risk / Unviable';
  } else if (clampedNetMarginPct < 20) {
    viabilityStatus = 'Conservative';
  }

  return {
    clampedNetMarginPct,
    clampedRoiPct,
    isViable: viabilityStatus !== 'High Risk / Unviable',
    viabilityStatus,
    reasons
  };
}
