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

/**
 * Calculates Damerau-Levenshtein edit distance between two strings,
 * accounting for insertions, deletions, substitutions, and transpositions of adjacent characters.
 */
export function damerauLevenshteinDistance(a: string, b: string): number {
  const strA = a.toLowerCase().trim();
  const strB = b.toLowerCase().trim();
  const lenA = strA.length;
  const lenB = strB.length;

  if (lenA === 0) return lenB;
  if (lenB === 0) return lenA;

  const d: number[][] = Array.from({ length: lenA + 1 }, () => Array(lenB + 1).fill(0));

  for (let i = 0; i <= lenA; i++) d[i][0] = i;
  for (let j = 0; j <= lenB; j++) d[0][j] = j;

  for (let i = 1; i <= lenA; i++) {
    for (let j = 1; j <= lenB; j++) {
      const cost = strA[i - 1] === strB[j - 1] ? 0 : 1;
      d[i][j] = Math.min(
        d[i - 1][j] + 1,       // deletion
        d[i][j - 1] + 1,       // insertion
        d[i - 1][j - 1] + cost // substitution
      );

      // Adjacent Transposition
      if (i > 1 && j > 1 && strA[i - 1] === strB[j - 2] && strA[i - 2] === strB[j - 1]) {
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + cost);
      }
    }
  }

  return d[lenA][lenB];
}

export interface QueryTypoResult {
  originalQuery: string;
  normalizedQuery: string;
  isCorrected: boolean;
  isInvalidOrGibberish: boolean;
  statusTag: '✅ Valid / Clean Query' | '🔧 Corrected Typo' | '⚠️ Invalid / High Typo Error - Discarded from Discovery Tree';
  correctionSource?: 'live-serp-suggestion' | 'damerau-levenshtein-fuzzy' | 'none';
  editDistance: number;
  reason: string;
}

const KNOWN_COMMERCIAL_DICTIONARY = new Set([
  "berberine", "powder", "organic", "turmeric", "apigenin", "ergothioneine", "spermidine",
  "electrolytes", "electrolyte", "supplement", "supplements", "creatine", "protein", "vitamins",
  "vitamin", "magnesium", "collagen", "ashwagandha", "zinc", "drops", "gummies", "extract",
  "probiotics", "oil", "serum", "cream", "capsules", "capsule", "tea", "dhm", "warmer",
  "stand", "holder", "dispenser", "scrubber", "mat", "tray", "grinder", "scale", "press",
  "maker", "bottle", "tumbler", "mug", "pan", "pot", "knife", "rack", "organizer",
  "pitcher", "spoon", "fork", "spatula", "container", "box", "ramp", "perch", "bowl",
  "feeder", "bed", "collar", "leash", "harness", "toy", "scratcher", "fountain", "carrier",
  "crate", "litter", "clipper", "shampoo", "hooks", "hook", "case", "pouch", "bag",
  "backpack", "shelf", "caddy", "divider", "hanger", "cover", "cushion", "pillow",
  "blanket", "curtain", "lamp", "light", "charger", "cable", "adapter", "mount", "strap",
  "pad", "cleaner", "brush", "best", "top", "natural", "pure", "pro", "premium", "sugar free",
  "portable", "travel", "mini", "compact", "small", "large", "heavy duty", "stainless steel",
  "wooden", "silicone", "magnetic", "cordless", "rechargeable", "set", "kit", "pack",
  "handle", "grip", "ergonomic", "phytosome", "carnivore", "unflavored", "keto", "vegan",
  "raw", "crochet", "espresso", "puck", "screen", "sourdough", "walnut", "couch",
  "cast", "iron", "pour", "over"
]);

function isLinguisticallyValidWord(word: string): boolean {
  if (!word || word.length <= 3) return true;
  if (/^\d+(mm|mg|oz|lb|g|kg|ml|pack|ct)?$/i.test(word)) return true;
  // Must contain at least one vowel
  if (!/[aeiouy]/i.test(word)) return false;
  // Cannot have 5+ consecutive consonants
  if (/[bcdfghjklmnpqrstvwxyz]{5,}/i.test(word)) return false;
  // Cannot be keyboard smash
  if (/^[asdfghjkl]+$/i.test(word) || /^[qwertyuiop]+$/i.test(word) || /^[zxcvbnm]+$/i.test(word)) return false;
  return true;
}

/**
 * Validates, normalizes, and spell-checks a search query.
 * Fixes minor real-world buyer typos (edit distance <= 2 for words > 4 chars).
 * Rejects random keyboard smashing and severe edit distance (> 2) as invalid gibberish.
 */
export function normalizeAndCheckQueryTypo(
  query: string,
  liveCorrection?: string | null
): QueryTypoResult {
  const original = query ? query.trim() : "";
  const clean = original.toLowerCase();

  if (!clean || clean.length < 2) {
    return {
      originalQuery: original,
      normalizedQuery: original,
      isCorrected: false,
      isInvalidOrGibberish: true,
      statusTag: '⚠️ Invalid / High Typo Error - Discarded from Discovery Tree',
      correctionSource: 'none',
      editDistance: 0,
      reason: 'Query is empty or too short.'
    };
  }

  // Keyboard smash & unnatural character pattern tests
  const keyboardSmashPatterns = [
    /^[asdfghjkl]+$/i,
    /^[qwertyuiop]+$/i,
    /^[zxcvbnm]+$/i,
    /(.)\1{2,}/i, // 3+ repeated characters (e.g. bbbrrrberin, aaaaa)
    /[bcdfghjklmnpqrstvwxyz]{5,}/i // 5+ consecutive consonants
  ];

  for (const pattern of keyboardSmashPatterns) {
    if (pattern.test(clean)) {
      return {
        originalQuery: original,
        normalizedQuery: original,
        isCorrected: false,
        isInvalidOrGibberish: true,
        statusTag: '⚠️ Invalid / High Typo Error - Discarded from Discovery Tree',
        correctionSource: 'none',
        editDistance: 99,
        reason: 'Detected keyboard smashing or unnatural character repetition.'
      };
    }
  }

  // If Amazon live "Showing results for..." suggestion is provided
  if (liveCorrection && liveCorrection.trim()) {
    const cleanLive = liveCorrection.trim().toLowerCase();
    const totalDist = damerauLevenshteinDistance(clean, cleanLive);
    if (totalDist > 0 && totalDist <= 4) {
      return {
        originalQuery: original,
        normalizedQuery: cleanLive,
        isCorrected: true,
        isInvalidOrGibberish: false,
        statusTag: '🔧 Corrected Typo',
        correctionSource: 'live-serp-suggestion',
        editDistance: totalDist,
        reason: `Normalized via Amazon live SERP correction ("Showing results for ${cleanLive}").`
      };
    }
  }

  // Token-level Fuzzy Edit Distance Normalization
  const tokens = clean.split(/\s+/).filter(Boolean);
  const normalizedTokens: string[] = [];
  let totalEditDistance = 0;
  let correctedAny = false;
  let hasUncorrectableGibberish = false;

  for (const token of tokens) {
    // If token is number/measurement or short word, keep as-is
    if (/^\d+(mg|g|oz|lb|ml|pack|ct)?$/i.test(token) || token.length <= 3) {
      normalizedTokens.push(token);
      continue;
    }

    if (KNOWN_COMMERCIAL_DICTIONARY.has(token)) {
      normalizedTokens.push(token);
      continue;
    }

    // Check if token is a typo of a known commercial dictionary term
    let bestMatch: string | null = null;
    let minDistance = 99;

    for (const dictWord of KNOWN_COMMERCIAL_DICTIONARY) {
      const dist = damerauLevenshteinDistance(token, dictWord);
      if (dist <= 2 && dist < minDistance) {
        minDistance = dist;
        bestMatch = dictWord;
      }
    }

    if (bestMatch && minDistance <= 2) {
      normalizedTokens.push(bestMatch);
      totalEditDistance += minDistance;
      correctedAny = true;
    } else if (isLinguisticallyValidWord(token)) {
      // Valid English token not in dictionary
      normalizedTokens.push(token);
    } else {
      // Token fails linguistic validity and has edit distance > 2
      hasUncorrectableGibberish = true;
      normalizedTokens.push(token);
    }
  }

  if (hasUncorrectableGibberish) {
    return {
      originalQuery: original,
      normalizedQuery: original,
      isCorrected: false,
      isInvalidOrGibberish: true,
      statusTag: '⚠️ Invalid / High Typo Error - Discarded from Discovery Tree',
      correctionSource: 'none',
      editDistance: totalEditDistance || 99,
      reason: 'Contains uncorrectable typo or gibberish tokens (edit distance > 2).'
    };
  }

  const normalizedQuery = normalizedTokens.join(" ");

  if (correctedAny && normalizedQuery !== clean) {
    return {
      originalQuery: original,
      normalizedQuery,
      isCorrected: true,
      isInvalidOrGibberish: false,
      statusTag: '🔧 Corrected Typo',
      correctionSource: 'damerau-levenshtein-fuzzy',
      editDistance: totalEditDistance,
      reason: `Corrected typo using Damerau-Levenshtein distance (<= 2 edits): "${original}" -> "${normalizedQuery}".`
    };
  }

  return {
    originalQuery: original,
    normalizedQuery: clean,
    isCorrected: false,
    isInvalidOrGibberish: false,
    statusTag: '✅ Valid / Clean Query',
    correctionSource: 'none',
    editDistance: 0,
    reason: 'Valid commercial search query.'
  };
}
