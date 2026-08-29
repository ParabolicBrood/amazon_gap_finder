export type TitleMatchType = 'Exact Match' | 'Normalized Semantic Match' | 'Partial / Noise Match' | 'No Match';
export type TitleMatchTier = 1 | 2 | 3;

export interface TitleMatchResult {
  tier: TitleMatchTier;
  matchType: TitleMatchType;
  isMatch: boolean; // true for Tier 1 and Tier 2, false for Tier 3 (Missing Gap)
  matchedStems: string[];
  missingStems: string[];
}

export interface RelevancyGapCalculationResult {
  relevancyGapPercent: number; // Formula certified Relevancy Gap % (Tier 3 Organic Competitors / Total Organic Sampled * 100)
  totalSampled: number;
  organicSampled: number;
  sponsoredSampled: number;
  organicTier1Count: number;
  organicTier2Count: number;
  organicTier3Count: number; // Missing Gap count
  sponsoredTier1Count: number;
  sponsoredTier2Count: number;
  sponsoredTier3Count: number;
  sponsoredGapPercent: number;
  breakdown: {
    exactMatchCount: number;
    normalizedMatchCount: number;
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
  "capsules": "capsule",
  "caps": "cap",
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
  "warmer": "warmer"
};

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
  const clean = text.toLowerCase().trim().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ");
  if (!clean) return [];

  const rawTokens = clean.split(" ").filter(Boolean);
  const coreTokens = rawTokens.filter(t => !COMMON_STOP_WORDS.has(t));
  const tokensToStem = coreTokens.length > 0 ? coreTokens : rawTokens;

  return tokensToStem.map(t => stemWord(t));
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
    : keyword.toLowerCase().trim().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ");

  if (!cleanKw) {
    return {
      tier: 3,
      matchType: 'No Match',
      isMatch: false,
      matchedStems: [],
      missingStems: []
    };
  }

  const cleanTitleStr = cleanAmazonTitle(title);
  const kwStems = precomputedKwData ? precomputedKwData.kwStems : tokenizeAndStem(keyword);

  // Tier 1: Unbroken sequence of query tokens present in competitor title
  if (cleanTitleStr.includes(cleanKw)) {
    return {
      tier: 1,
      matchType: 'Exact Match',
      isMatch: true,
      matchedStems: kwStems,
      missingStems: []
    };
  }

  if (kwStems.length === 0) {
    return {
      tier: 3,
      matchType: 'No Match',
      isMatch: false,
      matchedStems: [],
      missingStems: []
    };
  }

  const titleStemsSet = new Set(tokenizeAndStem(cleanTitleStr));

  const matchedStems = kwStems.filter(s => titleStemsSet.has(s));
  const missingStems = kwStems.filter(s => !titleStemsSet.has(s));

  // Tier 2: All query root stems present in title regardless of inflections or word order
  if (matchedStems.length === kwStems.length) {
    return {
      tier: 2,
      matchType: 'Normalized Semantic Match',
      isMatch: true,
      matchedStems,
      missingStems: []
    };
  }

  // Tier 3: Core query noun or defining qualifier is completely absent from competitor title
  const matchType: TitleMatchType = matchedStems.length > 0 ? 'Partial / Noise Match' : 'No Match';
  return {
    tier: 3,
    matchType,
    isMatch: false,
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
      relevancyGapPercent: 0,
      totalSampled: 0,
      organicSampled: 0,
      sponsoredSampled: 0,
      organicTier1Count: 0,
      organicTier2Count: 0,
      organicTier3Count: 0,
      sponsoredTier1Count: 0,
      sponsoredTier2Count: 0,
      sponsoredTier3Count: 0,
      sponsoredGapPercent: 0,
      breakdown: {
        exactMatchCount: 0,
        normalizedMatchCount: 0,
        missingGapCount: 0
      }
    };
  }

  const organicListings = listings.filter(l => !l.sponsored);
  const sponsoredListings = listings.filter(l => Boolean(l.sponsored));

  // Performance Optimization: Precompute keyword cleaning and stemming once for all listings
  const cleanKw = keyword.toLowerCase().trim().replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ");
  const kwStems = tokenizeAndStem(keyword);
  const precomputedKwData: PrecomputedKeywordData = { cleanKw, kwStems };

  let organicTier1Count = 0;
  let organicTier2Count = 0;
  let organicTier3Count = 0;

  organicListings.forEach(l => {
    const res = classifyTitleMatchTier(l.title, keyword, precomputedKwData);
    if (res.tier === 1) organicTier1Count++;
    else if (res.tier === 2) organicTier2Count++;
    else organicTier3Count++;
  });

  let sponsoredTier1Count = 0;
  let sponsoredTier2Count = 0;
  let sponsoredTier3Count = 0;

  sponsoredListings.forEach(l => {
    const res = classifyTitleMatchTier(l.title, keyword, precomputedKwData);
    if (res.tier === 1) sponsoredTier1Count++;
    else if (res.tier === 2) sponsoredTier2Count++;
    else sponsoredTier3Count++;
  });

  // Calculate organic Relevancy Gap % using Formula Certification
  // If organic listings are present, use organic sampled; if only sponsored exist, fallback to total.
  const targetOrganicCount = organicListings.length > 0 ? organicListings.length : listings.length;
  const targetOrganicTier3Count = organicListings.length > 0
    ? organicTier3Count
    : listings.reduce((acc, l) => acc + (classifyTitleMatchTier(l.title, keyword, precomputedKwData).tier === 3 ? 1 : 0), 0);

  const relevancyGapPercent = Math.round((targetOrganicTier3Count / targetOrganicCount) * 100);

  const sponsoredGapPercent = sponsoredListings.length > 0
    ? Math.round((sponsoredTier3Count / sponsoredListings.length) * 100)
    : 0;

  return {
    relevancyGapPercent,
    totalSampled: listings.length,
    organicSampled: organicListings.length,
    sponsoredSampled: sponsoredListings.length,
    organicTier1Count,
    organicTier2Count,
    organicTier3Count,
    sponsoredTier1Count,
    sponsoredTier2Count,
    sponsoredTier3Count,
    sponsoredGapPercent,
    breakdown: {
      exactMatchCount: organicTier1Count,
      normalizedMatchCount: organicTier2Count,
      missingGapCount: organicTier3Count
    }
  };
}
