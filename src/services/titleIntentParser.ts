export type TitleMatchType =
  | 'Exact Phrase Match'
  | 'Broad Token-Set Match'
  | 'Partial / Core Noun Match'
  | 'True Missing Gap'
  | 'Exact Match'
  | 'Normalized Semantic Match';

export type TitleMatchTier = 1 | 2 | 3 | 4;

export interface TitleMatchResult {
  tier: TitleMatchTier;
  matchType: TitleMatchType;
  isMatch: boolean; // true for Tier 1 and Tier 2 (Direct/Strong Match), false for Tier 3 and Tier 4 (Gap)
  matchWeight: number; // 1.0 (Tier 1), 0.85 (Tier 2), 0.4 (Tier 3), 0.0 (Tier 4)
  matchedStems: string[];
  missingStems: string[];
}

export interface RelevancyGapCalculationResult {
  relevancyCoveragePercent: number; // Coverage % = ((Tier 1 * 1.0 + Tier 2 * 0.85 + Tier 3 * 0.4) / Total) * 100
  relevancyGapPercent: number; // True Relevancy Gap % = 100% - Coverage %
  totalSampled: number;
  organicSampled: number;
  sponsoredSampled: number;
  organicTier1Count: number;
  organicTier2Count: number;
  organicTier3Count: number;
  organicTier4Count: number;
  sponsoredTier1Count: number;
  sponsoredTier2Count: number;
  sponsoredTier3Count: number;
  sponsoredTier4Count: number;
  sponsoredGapPercent: number;
  breakdown: {
    exactMatchCount: number;
    broadMatchCount: number;
    partialMatchCount: number;
    missingGapCount: number;
  };
}

export const RECOGNIZED_BIG_BRANDS = [
  'metamucil', 'crystal light', 'gatorade', 'propel', 'carnation', 'isopure',
  'iso100', 'dymatize', 'nespresso', 'keurig', 'zeasorb', 'tide', 'gain',
  'liquid iv', 'celsius', 'juliet has a gun', 'ella ola'
];

export function isRecognizedBigBrand(phrase: string): boolean {
  if (!phrase) return false;
  const norm = phrase.toLowerCase().trim();
  return RECOGNIZED_BIG_BRANDS.some(brand => {
    const b = brand.toLowerCase();
    // Word boundary match or substring match for multi-word / trademark terms
    if (norm === b || norm.startsWith(b + ' ') || norm.endsWith(' ' + b) || norm.includes(' ' + b + ' ')) {
      return true;
    }
    // Direct inclusion check for terms
    return norm.includes(b);
  });
}

export const LEADING_FORMAT_TOKENS = new Set([
  'powder', 'powdered', 'tea', 'packets', 'packet', 'extract', 'drops', 'drop',
  'mix', 'syrup', 'gummies', 'gummy', 'capsules', 'capsule', 'tablets', 'tablet',
  'sachet', 'chews', 'pills', 'pill'
]);

/**
 * Normalizes a format token to its canonical singular noun form.
 */
export function normalizeFormatToken(token: string): string {
  const norm = token.toLowerCase().trim();
  if (norm === 'powdered') return 'powder';
  if (norm === 'packets') return 'packet';
  if (norm === 'drops') return 'drop';
  if (norm === 'gummies') return 'gummy';
  if (norm === 'capsules') return 'capsule';
  if (norm === 'tablets') return 'tablet';
  if (norm === 'pills') return 'pill';
  return norm;
}

/**
 * Detects if a phrase starts with a format token (e.g. `powder xylitol`, `powdered quercetin`, `powder yogurt starter`).
 */
export function isFormatFirstPhrase(phrase: string): boolean {
  if (!phrase) return false;
  const clean = phrase.toLowerCase().trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length < 2) return false;
  return LEADING_FORMAT_TOKENS.has(words[0]);
}

/**
 * Checks if a phrase is an unranked raw inverted phrase (format-first).
 */
export function isRawInvertedPhrase(phrase: string): boolean {
  return isFormatFirstPhrase(phrase);
}

/**
 * Automatically evaluates and canonicalizes format-first phrases to natural order `[ingredient/modifier] + [format]`.
 * e.g., `powder xylitol` -> `xylitol powder`
 * `powdered quercetin` -> `quercetin powder`
 * `powder yogurt starter` -> `yogurt starter powder`
 *
 * Preserves clean non-format-first phrases such as `glycine pure powder` and `nmn pure powder`.
 */
export function canonicalizeFormatFirstPhrase(phrase: string): string {
  if (!phrase) return '';
  const clean = phrase.toLowerCase().trim();
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length < 2) return clean;

  const firstWord = words[0];
  if (!LEADING_FORMAT_TOKENS.has(firstWord)) {
    return clean;
  }

  const normalizedFormat = normalizeFormatToken(firstWord);
  const ingredientTokens = words.slice(1);

  // Re-order: [ingredient/modifier tokens] + [canonical format token]
  return `${ingredientTokens.join(' ')} ${normalizedFormat}`.trim();
}

export const COMMON_TYPO_TOKENS = [
  'gor', 'teaa', 'pwoder', 'poowder', 'paks', 'packts', 'flavour', 'fleavor',
  'watr', 'warter', 'dink', 'drnk'
];

export function containsTypoOrGarbledToken(phrase: string): boolean {
  if (!phrase) return false;
  const clean = phrase.toLowerCase().trim();
  const words = clean.split(/[\s\-_\/]+/).filter(Boolean);
  return words.some(w => COMMON_TYPO_TOKENS.includes(w));
}

const COMMON_STOP_WORDS = new Set([
  "for", "with", "and", "or", "in", "the", "a", "an", "of", "to", "by", "on", "at", "from"
]);

const STEM_EXCEPTIONS: Record<string, string> = {
  "powders": "powder",
  "powdered": "powder",
  "packets": "packet",
  "packet": "packet",
  "packs": "pack",
  "pack": "pack",
  "teas": "tea",
  "tea": "tea",
  "drops": "drop",
  "drop": "drop",
  "capsules": "capsule",
  "capsule": "capsule",
  "caps": "cap",
  "cap": "cap",
  "gummies": "gummy",
  "gummy": "gummy",
  "berries": "berry",
  "berry": "berry",
  "shoes": "shoe",
  "shoe": "shoe",
  "running": "run",
  "runner": "run",
  "runners": "run",
  "electrolytes": "electrolyte",
  "electrolyte": "electrolyte",
  "supplements": "supplement",
  "supplement": "supplement",
  "vitamins": "vitamin",
  "vitamin": "vitamin",
  "accessories": "accessory",
  "accessory": "accessory",
  "chargers": "charger",
  "charger": "charger",
  "cleaners": "cleaner",
  "cleaner": "cleaner",
  "scrubbers": "scrubber",
  "scrubber": "scrubber",
  "warmers": "warmer",
  "warmer": "warmer",
  "gluta": "glutathione",
  "glutathione": "glutathione",
  "l-glutathione": "glutathione",
  "sweeteners": "sweetener",
  "sweetener": "sweetener"
};

const RECOGNIZED_CORE_NOUNS = new Set([
  "electrolytes", "electrolyte", "powder", "capsules", "capsule", "cap", "tea", "turmeric",
  "berberine", "apigenin", "ergothioneine", "spermidine", "dhm", "supplement", "supplements",
  "creatine", "protein", "vitamins", "vitamin", "magnesium", "collagen", "ashwagandha",
  "zinc", "drops", "gummies", "gummy", "extract", "probiotics", "oil", "serum", "cream",
  "warmer", "stand", "holder", "dispenser", "scrubber", "mat", "tray", "grinder",
  "scale", "press", "maker", "bottle", "tumbler", "mug", "pan", "pot", "knife",
  "rack", "organizer", "pitcher", "spoon", "fork", "spatula", "container", "box",
  "milk", "honey", "glutathione", "whey", "isolate", "sweetener", "sachet", "pack", "packet"
]);

const TITLE_FILLER_PATTERNS = [
  /\[.*?\]/g,
  /\(.*?\)/g,
  /\b\d+\s*-\s*pack\b/gi,
  /\bpack\s+of\s+\d+\b/gi,
  /\b\d+\s*pack\b/gi,
  /\b\d+%\s*pure\s*organic\b/gi,
  /\b\d+%\s*natural\b/gi,
  /\bbest\s+gift\b/gi,
  /\btop\s+rated\b/gi,
  /\bpremium\s+quality\b/gi,
  /\bupgraded\s+version\b/gi,
  /\b202[4-9]\b/g,
];

/**
 * Cleans raw Amazon title string by removing promotional filler, years, pack numbers, and punctuation.
 */
export function cleanAmazonTitle(title: string): string {
  let cleaned = title.toLowerCase();

  for (const pattern of TITLE_FILLER_PATTERNS) {
    cleaned = cleaned.replace(pattern, " ");
  }

  cleaned = cleaned.replace(/[.,\-\/()\[\]|&+]/g, " ");
  cleaned = cleaned.replace(/[^a-z0-9\s]/g, " ");
  return cleaned.replace(/\s+/g, " ").trim();
}

/**
 * Stems an English word token to its root form handling plurals (-s, -es, -ies),
 * participle inflections (-ing, -ed, -er), and ecommerce terminology.
 */
export function stemWord(word: string): string {
  const cleanWord = word.toLowerCase().trim().replace(/[^a-z0-9]/g, "");
  if (!cleanWord || cleanWord.length <= 2) return cleanWord;

  if (STEM_EXCEPTIONS[cleanWord]) {
    return STEM_EXCEPTIONS[cleanWord];
  }

  // Plurals: -ies -> -y (e.g., berries -> berry, gummies -> gummy)
  if (cleanWord.endsWith("ies") && cleanWord.length > 4) {
    return cleanWord.slice(0, -3) + "y";
  }

  // Plurals: -es -> base (e.g., boxes -> box, glasses -> glass, watches -> watch)
  if (cleanWord.endsWith("es") && cleanWord.length > 4) {
    if (
      cleanWord.endsWith("shes") ||
      cleanWord.endsWith("ches") ||
      cleanWord.endsWith("sses") ||
      cleanWord.endsWith("xes") ||
      cleanWord.endsWith("zes")
    ) {
      return cleanWord.slice(0, -2);
    }
    return cleanWord.slice(0, -1);
  }

  // Plurals: -s -> base (e.g., powders -> powder, shoes -> shoe)
  if (cleanWord.endsWith("s") && !cleanWord.endsWith("ss") && cleanWord.length > 3) {
    return cleanWord.slice(0, -1);
  }

  // Participles: -ing (e.g., running -> run, walking -> walk)
  if (cleanWord.endsWith("ing") && cleanWord.length > 5) {
    const base = cleanWord.slice(0, -3);
    if (base.length >= 3 && base[base.length - 1] === base[base.length - 2]) {
      return base.slice(0, -1);
    }
    return base;
  }

  // Inflections: -ed (e.g., upgraded -> upgrade, weighted -> weight)
  if (cleanWord.endsWith("ed") && cleanWord.length > 4) {
    return cleanWord.slice(0, -2);
  }

  // Inflections: -er (e.g., warmer -> warm, runner -> run)
  if (cleanWord.endsWith("er") && cleanWord.length > 4) {
    return cleanWord.slice(0, -2);
  }

  return cleanWord;
}

/**
 * Tokenizes text into stemmed root tokens, removing stop words.
 */
export function tokenizeAndStem(text: string): string[] {
  const clean = text.toLowerCase().trim().replace(/[.,\-\/()\[\]|&+]/g, " ").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ");
  if (!clean) return [];

  const rawTokens = clean.split(" ").filter(Boolean);
  const coreTokens = rawTokens.filter(t => !COMMON_STOP_WORDS.has(t));
  const tokensToStem = coreTokens.length > 0 ? coreTokens : rawTokens;

  return tokensToStem.map(t => stemWord(t));
}

function isSubarrayConsecutive(titleStems: string[], kwStems: string[]): boolean {
  if (kwStems.length === 0 || titleStems.length < kwStems.length) return false;
  for (let i = 0; i <= titleStems.length - kwStems.length; i++) {
    let match = true;
    for (let j = 0; j < kwStems.length; j++) {
      if (titleStems[i + j] !== kwStems[j]) {
        match = false;
        break;
      }
    }
    if (match) return true;
  }
  return false;
}

function checkCoreNounMatch(kwStems: string[], matchedStems: string[]): boolean {
  if (matchedStems.length === 0) return false;
  const matchedSet = new Set(matchedStems);

  for (const stem of kwStems) {
    if (RECOGNIZED_CORE_NOUNS.has(stem) && matchedSet.has(stem)) {
      return true;
    }
  }

  const lastKwStem = kwStems[kwStems.length - 1];
  if (matchedSet.has(lastKwStem)) {
    return true;
  }

  return false;
}

/**
 * Classifies title matching into a 3-tier hierarchy:
 * - Tier 1 (Exact Match): Unbroken sequence of query tokens present in competitor title (case-insensitive).
 * - Tier 2 (Normalized / Stemmed Match): All query root stems present in title regardless of inflections or word order.
 * - Tier 3 (Missing Gap / Blue Ocean Void): Core query noun or defining qualifier is completely absent from competitor title.
 */
export interface PrecomputedKeywordData {
  cleanKw: string;
  kwStems: string[];
}

/**
 * Classifies title matching into a 3-tier hierarchy:
 * - Tier 1 (Exact Match): Unbroken sequence of query tokens present in competitor title (case-insensitive).
 * - Tier 2 (Normalized / Stemmed Match): All query root stems present in title regardless of inflections or word order.
 * - Tier 3 (Missing Gap / Blue Ocean Void): Core query noun or defining qualifier is completely absent from competitor title.
 *
 * Performance Note: Precomputed `kwData` can be provided when evaluating against many titles to avoid repeated regex & stemming overhead.
 */
export function classifyTitleMatchTier(
  title: string,
  keyword: string,
  precomputedKwData?: PrecomputedKeywordData
): TitleMatchResult {
  const cleanKw = precomputedKwData
    ? precomputedKwData.cleanKw
    : keyword.toLowerCase().trim().replace(/[.,\-\/()\[\]|&+]/g, " ").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ");

  if (!cleanKw) {
    return {
      tier: 4,
      matchType: 'True Missing Gap',
      isMatch: false,
      matchWeight: 0.0,
      matchedStems: [],
      missingStems: []
    };
  }

  const cleanTitleStr = cleanAmazonTitle(title);
  const kwStems = precomputedKwData ? precomputedKwData.kwStems : tokenizeAndStem(keyword);

  if (kwStems.length === 0) {
    return {
      tier: 4,
      matchType: 'True Missing Gap',
      isMatch: false,
      matchWeight: 0.0,
      matchedStems: [],
      missingStems: []
    };
  }

  const titleStems = tokenizeAndStem(cleanTitleStr);
  const titleStemsSet = new Set(titleStems);

  const matchedStems = kwStems.filter(s => titleStemsSet.has(s));
  const missingStems = kwStems.filter(s => !titleStemsSet.has(s));

  // Tier 1 (Exact Phrase Match): Stemmed query tokens appear consecutively in the title in identical order
  const isConsecutiveMatch = cleanTitleStr.includes(cleanKw) || isSubarrayConsecutive(titleStems, kwStems);
  if (isConsecutiveMatch) {
    return {
      tier: 1,
      matchType: 'Exact Phrase Match',
      isMatch: true,
      matchWeight: 1.0,
      matchedStems: kwStems,
      missingStems: []
    };
  }

  // Tier 2 (Broad Token-Set Match): ALL essential/core query tokens appear anywhere in the title
  if (matchedStems.length === kwStems.length) {
    return {
      tier: 2,
      matchType: 'Broad Token-Set Match',
      isMatch: true,
      matchWeight: 0.85,
      matchedStems,
      missingStems: []
    };
  }

  // Tier 3 (Partial / Core Noun Match): Core root noun is present, but modifier is missing
  const hasCoreNoun = checkCoreNounMatch(kwStems, matchedStems);
  if (hasCoreNoun && matchedStems.length > 0) {
    return {
      tier: 3,
      matchType: 'Partial / Core Noun Match',
      isMatch: false,
      matchWeight: 0.4,
      matchedStems,
      missingStems
    };
  }

  // Tier 4 (True Missing Gap): Title is missing the primary noun/format entirely
  return {
    tier: 4,
    matchType: 'True Missing Gap',
    isMatch: false,
    matchWeight: 0.0,
    matchedStems,
    missingStems
  };
}

/**
 * Classifies title match type string (backwards-compatible helper).
 */
export function classifyTitleMatch(
  title: string,
  keyword: string
): TitleMatchType {
  return classifyTitleMatchTier(title, keyword).matchType;
}

/**
 * Formula Certification:
 * Relevancy Gap % = (Count of Competitors in Tier 3 (Missing Gap) / Total Page 1 Competitors Sampled) * 100
 *
 * Ensures sponsored listings are tracked separately from organic listings so organic title density is not distorted.
 */
export function calculateRelevancyGap(
  listings: Array<{ title: string; sponsored?: boolean }>,
  keyword: string
): RelevancyGapCalculationResult {
  if (!listings || listings.length === 0) {
    return {
      relevancyCoveragePercent: 0,
      relevancyGapPercent: 0,
      totalSampled: 0,
      organicSampled: 0,
      sponsoredSampled: 0,
      organicTier1Count: 0,
      organicTier2Count: 0,
      organicTier3Count: 0,
      organicTier4Count: 0,
      sponsoredTier1Count: 0,
      sponsoredTier2Count: 0,
      sponsoredTier3Count: 0,
      sponsoredTier4Count: 0,
      sponsoredGapPercent: 0,
      breakdown: {
        exactMatchCount: 0,
        broadMatchCount: 0,
        partialMatchCount: 0,
        missingGapCount: 0
      }
    };
  }

  const organicListings = listings.filter(l => !l.sponsored);
  const sponsoredListings = listings.filter(l => Boolean(l.sponsored));

  const cleanKw = keyword.toLowerCase().trim().replace(/[.,\-\/()\[\]|&+]/g, " ").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ");
  const kwStems = tokenizeAndStem(keyword);
  const precomputedKwData: PrecomputedKeywordData = { cleanKw, kwStems };

  let organicTier1Count = 0;
  let organicTier2Count = 0;
  let organicTier3Count = 0;
  let organicTier4Count = 0;
  let organicWeightedSum = 0;

  const targetOrganicListings = organicListings.length > 0 ? organicListings : listings;

  targetOrganicListings.forEach(l => {
    const res = classifyTitleMatchTier(l.title, keyword, precomputedKwData);
    organicWeightedSum += res.matchWeight;
    if (res.tier === 1) organicTier1Count++;
    else if (res.tier === 2) organicTier2Count++;
    else if (res.tier === 3) organicTier3Count++;
    else organicTier4Count++;
  });

  let sponsoredTier1Count = 0;
  let sponsoredTier2Count = 0;
  let sponsoredTier3Count = 0;
  let sponsoredTier4Count = 0;
  let sponsoredWeightedSum = 0;

  sponsoredListings.forEach(l => {
    const res = classifyTitleMatchTier(l.title, keyword, precomputedKwData);
    sponsoredWeightedSum += res.matchWeight;
    if (res.tier === 1) sponsoredTier1Count++;
    else if (res.tier === 2) sponsoredTier2Count++;
    else if (res.tier === 3) sponsoredTier3Count++;
    else sponsoredTier4Count++;
  });

  const organicTotal = targetOrganicListings.length;
  const relevancyCoveragePercent = Math.min(100, Math.max(0, Math.round((organicWeightedSum / organicTotal) * 100)));
  const relevancyGapPercent = Math.max(0, 100 - relevancyCoveragePercent);

  const sponsoredTotal = sponsoredListings.length;
  const sponsoredCoveragePercent = sponsoredTotal > 0
    ? Math.min(100, Math.max(0, Math.round((sponsoredWeightedSum / sponsoredTotal) * 100)))
    : 0;
  const sponsoredGapPercent = sponsoredTotal > 0 ? Math.max(0, 100 - sponsoredCoveragePercent) : 0;

  return {
    relevancyCoveragePercent,
    relevancyGapPercent,
    totalSampled: listings.length,
    organicSampled: organicListings.length,
    sponsoredSampled: sponsoredListings.length,
    organicTier1Count,
    organicTier2Count,
    organicTier3Count,
    organicTier4Count,
    sponsoredTier1Count,
    sponsoredTier2Count,
    sponsoredTier3Count,
    sponsoredTier4Count,
    sponsoredGapPercent,
    breakdown: {
      exactMatchCount: organicTier1Count,
      broadMatchCount: organicTier2Count,
      partialMatchCount: organicTier3Count,
      missingGapCount: organicTier4Count
    }
  };
}
