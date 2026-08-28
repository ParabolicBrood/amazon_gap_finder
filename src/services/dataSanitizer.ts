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

export {
  evaluatePathBRegulatoryGate,
  type PathClassification,
  type RegulatoryGateResult,
  FDA_MEDICAL_CLAIM_FLAGS,
  RESTRICTED_BOTANICALS_INGREDIENTS,
  EPA_PESTICIDE_TRIGGERS,
  HAZARDOUS_GATED_ITEMS,
  TRADEMARKED_BRANDS
} from './pathBRegulatoryFilter';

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
