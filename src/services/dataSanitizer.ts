/**
 * src/services/dataSanitizer.ts
 * Centralized Data Sanitization & Unit Economics Sanity Validator
 * Enforces realistic Amazon FBA financial boundaries and data provenance rules.
 */

export interface FinancialSanityResult {
  clampedNetMarginPct: number;
  clampedRoiPct: number;
  isViable: boolean;
  viabilityStatus: 'Healthy' | 'Conservative' | 'High Risk / Unviable';
  reasons: string[];
}

/**
 * Validates and clamps Net Margin & ROI to realistic e-commerce bounds.
 * Margin Realistic Band: 15% – 45%, Hard Ceiling: 55%.
 * ROI Realistic Band: 80% – 180%, Hard Plausibility Ceiling: 250%.
 */
export function sanitizeFinancialBounds(
  rawMarginPct: number,
  rawRoiPct: number,
  sellingPrice: number = 29.99,
  cogsFOB: number = 5.00
): FinancialSanityResult {
  const reasons: string[] = [];

  // Price Rationality check ($14.99 - $89.99 standard private label)
  if (sellingPrice < 14.99) {
    reasons.push(`Selling price ($${sellingPrice.toFixed(2)}) is below standard private label threshold ($14.99), risking low net margin dollars.`);
  } else if (sellingPrice > 89.99) {
    reasons.push(`Selling price ($${sellingPrice.toFixed(2)}) exceeds typical parcel item price ceiling ($89.99).`);
  }

  // Landed COGS check (18% - 35% of target selling price)
  const cogsRatio = sellingPrice > 0 ? (cogsFOB / sellingPrice) * 100 : 0;
  if (cogsRatio > 35) {
    reasons.push(`COGS represents ${cogsRatio.toFixed(1)}% of selling price (exceeds recommended 35% ceiling).`);
  }

  // Margin Clamping & Viability
  const clampedNetMarginPct = Math.max(-100, Math.min(55, rawMarginPct));
  if (rawMarginPct > 55) {
    reasons.push(`Unclamped net margin (${rawMarginPct.toFixed(1)}%) exceeded hard ceiling (55%) and was clamped to 55%.`);
  }

  // ROI Clamping & Viability
  const clampedRoiPct = Math.max(-100, Math.min(250, rawRoiPct));
  if (rawRoiPct > 250) {
    reasons.push(`Unclamped ROI (${rawRoiPct.toFixed(1)}%) exceeded plausibility ceiling (250%) and was clamped to 250%.`);
  }

  let viabilityStatus: 'Healthy' | 'Conservative' | 'High Risk / Unviable' = 'Healthy';
  if (clampedNetMarginPct < 15 || clampedNetMarginPct > 55) {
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
