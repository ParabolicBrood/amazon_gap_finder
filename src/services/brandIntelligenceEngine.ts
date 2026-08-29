// src/services/brandIntelligenceEngine.ts
// Autonomous Dynamic Brand Detection, Trademark Purge, and Branded Volume Exclusion Engine
// Detects brand names autonomously from live Amazon search results (SERP), store attributes,
// influencer/doctor patterns, and FMCG trademark dictionaries with O(1) generic term protection.

export type BrandDetectionType =
  | 'influencer_doctor'
  | 'serp_registered'
  | 'fmcg_trademark'
  | 'brand_dominance';

export interface BrandDetectionResult {
  isBranded: boolean;
  brand?: string;
  brandType?: BrandDetectionType;
  confidence: number; // 0 - 100
  genericKeywordCandidate?: string; // keyword with brand token stripped out
  explanation?: string;
}

export interface SerpListingBrandInput {
  title: string;
  brand?: string;
  storeName?: string;
  storeUrl?: string;
  isSponsored?: boolean;
  boughtPastMonth?: number;
  salesVolume?: number;
  revenue?: number;
}

// In-Memory Dynamic Discovered Brand Registry
const DiscoveredBrandRegistry = new Set<string>();

export const TOP_FMCG_TRADEMARKS = [
  "lmnt", "liquid iv", "liquid i.v.", "celestial seasonings", "dr berg", "dr. berg", "doctor berg",
  "bloom", "ghia", "alani nu", "stanley", "yeti", "hydroflask", "thermoflask", "owala",
  "ag1", "athletic greens", "vital proteins", "nutrafol", "rogaine",
  "metamucil", "crystal light", "gatorade", "propel", "carnation", "isopure", "iso100",
  "dymatize", "nespresso", "keurig", "zeasorb", "tide", "gain", "celsius", "juliet has a gun",
  "ella ola", "pedialyte", "welch's", "welchs", "jolly rancher", "jollyrancher", "ultima",
  "calypso", "margaritaville", "yerba prima", "yerbaprima", "yamamasa", "yamamasa koyamen",
  "nike", "adidas", "apple", "anker", "dyson", "sony", "bose", "samsung", "fitbit",
  "logitech", "ninja", "instant pot", "elemental labs", "organifi", "dripdrop", "hydrant",
  "nuun", "bodyarmor", "liquid death", "drink lmnt"
];

export const GENERIC_COMMERCIAL_TERMS = new Set([
  "organic", "pure", "tea", "powder", "inulin", "apigenin", "glycine", "carnivore",
  "electrolytes", "electrolyte", "berberine", "dhm", "creatine", "collagen", "protein",
  "vitamins", "vitamin", "magnesium", "ashwagandha", "zinc", "drops", "gummies", "gummy",
  "extract", "probiotics", "oil", "serum", "cream", "warmer", "stand", "holder",
  "dispenser", "scrubber", "mat", "tray", "grinder", "scale", "press", "maker",
  "bottle", "tumbler", "mug", "pan", "pot", "knife", "rack", "organizer", "pitcher",
  "spoon", "fork", "spatula", "container", "box", "capsules", "capsule", "cap", "pills",
  "tablets", "syrup", "patch", "lotion", "chews", "sachet", "drink", "mix", "packets",
  "packet", "packs", "pack", "sugar free", "unflavored", "keto", "vegan", "raw",
  "portable", "travel", "mini", "compact", "small", "large", "heavy duty", "stainless steel",
  "wooden", "silicone", "magnetic", "cordless", "rechargeable", "for men", "for women",
  "for kids", "for dogs", "for cats", "best", "top", "supplement", "supplements",
  "set", "kit", "natural", "pro", "premium", "cleanser", "shampoo", "scrub", "balm"
]);

/**
 * Registers a brand dynamically in the in-memory registry.
 * Validates that generic commercial product terms are never registered as brands.
 */
export function registerDiscoveredBrand(brandName: string): boolean {
  if (!brandName) return false;
  const clean = brandName.toLowerCase().trim().replace(/['’]/g, "");
  if (!clean || clean.length < 2) return false;
  if (GENERIC_COMMERCIAL_TERMS.has(clean)) return false;

  const words = clean.split(/\s+/).filter(Boolean);
  if (words.every(w => GENERIC_COMMERCIAL_TERMS.has(w))) {
    return false;
  }

  DiscoveredBrandRegistry.add(clean);
  return true;
}

/**
 * Returns all dynamically registered brand names.
 */
export function getDiscoveredBrands(): string[] {
  return Array.from(DiscoveredBrandRegistry);
}

/**
 * Clears the dynamic brand registry (useful for testing & reset).
 */
export function clearDiscoveredBrandRegistry(): void {
  DiscoveredBrandRegistry.clear();
}

/**
 * Extracts store names, brand attributes, and store links from top 10 SERP listings
 * and dynamically stores them in the DiscoveredBrandRegistry.
 */
export function extractBrandsFromSerp(listings: SerpListingBrandInput[]): string[] {
  if (!listings || listings.length === 0) return [];

  const newlyDiscovered: string[] = [];
  const top10 = listings.slice(0, 10);

  const brandSales: Record<string, number> = {};
  let totalSales = 0;

  for (const item of top10) {
    let brandCandidate = item.brand?.trim();

    if (!brandCandidate && item.storeName) {
      const storeClean = item.storeName
        .replace(/visit the\s+/i, "")
        .replace(/\s+store/i, "")
        .replace(/\s+page/i, "")
        .replace(/^by\s+/i, "")
        .trim();
      if (storeClean) brandCandidate = storeClean;
    }

    if (!brandCandidate && item.storeUrl) {
      const storeMatch = item.storeUrl.match(/stores\/(?:page\/)?([^/?#]+)/i) || item.storeUrl.match(/\/([a-zA-Z0-9-]+)\/b/i);
      if (storeMatch && storeMatch[1]) {
        brandCandidate = storeMatch[1].replace(/-/g, ' ').trim();
      }
    }

    if (!brandCandidate && item.title) {
      const byMatch = item.title.match(/\bby\s+([A-Z0-9\s&'-]+?)(?:\s+store|\s*[-|,]|\s+(?:for|with|and|in)\b|$)/i);
      if (byMatch && byMatch[1]) {
        brandCandidate = byMatch[1].trim();
      }
    }

    if (brandCandidate) {
      const registered = registerDiscoveredBrand(brandCandidate);
      if (registered) newlyDiscovered.push(brandCandidate);

      const sales = item.boughtPastMonth ?? item.salesVolume ?? item.revenue ?? 1;
      const normBrand = brandCandidate.toLowerCase().trim();
      brandSales[normBrand] = (brandSales[normBrand] || 0) + sales;
      totalSales += sales;
    }
  }

  if (totalSales > 0) {
    for (const [b, sales] of Object.entries(brandSales)) {
      if (sales / totalSales >= 0.60) {
        registerDiscoveredBrand(b);
      }
    }
  }

  return Array.from(new Set(newlyDiscovered));
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isBrandWordBoundaryMatch(phrase: string, brand: string): boolean {
  const pNorm = phrase.toLowerCase().replace(/['’]/g, "'");
  const pStripped = phrase.toLowerCase().replace(/['’]/g, "");
  const bNorm = brand.toLowerCase().replace(/['’]/g, "'");
  const bStripped = brand.toLowerCase().replace(/['’]/g, "");

  if (pNorm === bNorm || pStripped === bStripped) return true;

  const bRegex = new RegExp(`\\b${escapeRegex(bNorm)}\\b`, 'i');
  const bStrippedRegex = new RegExp(`\\b${escapeRegex(bStripped)}\\b`, 'i');
  return bRegex.test(pNorm) || bStrippedRegex.test(pStripped);
}

function stripBrandToken(phrase: string, brand: string): string {
  const bNorm = brand.toLowerCase().replace(/['’]/g, "'");
  const bStripped = brand.toLowerCase().replace(/['’]/g, "");
  let stripped = phrase
    .replace(new RegExp(`\\b${escapeRegex(bNorm)}\\b`, 'gi'), '')
    .replace(new RegExp(`\\b${escapeRegex(bStripped)}\\b`, 'gi'), '');
  return stripped.replace(/\s+/g, ' ').trim();
}

/**
 * Autonomously detects brand names and trademarks in a search phrase using:
 * 1. Doctor / Influencer prefix patterns (e.g. dr [name], dr. [name], doctor [name])
 * 2. FMCG Trademark Dictionaries
 * 3. Dynamic DiscoveredBrandRegistry Set
 * 4. High-Dominance ASIN brand owners (>=60% share)
 */
export function detectBrandInKeyword(
  keyword: string,
  options?: { serpListings?: SerpListingBrandInput[] }
): BrandDetectionResult {
  if (!keyword || typeof keyword !== 'string') {
    return { isBranded: false, confidence: 0 };
  }

  const clean = keyword.toLowerCase().trim();
  if (!clean) return { isBranded: false, confidence: 0 };

  if (options?.serpListings && options.serpListings.length > 0) {
    extractBrandsFromSerp(options.serpListings);
  }

  // Pattern 1: Doctor / Influencer Prefixes (e.g., "dr berg", "dr. berg", "doctor berg")
  const docMatch = clean.match(/\b(dr|dr\.|doctor)\s+([a-z0-9]+)\b/i);
  if (docMatch) {
    const docName = docMatch[2].toLowerCase();
    if (!GENERIC_COMMERCIAL_TERMS.has(docName)) {
      const brandToken = `dr ${docName}`;
      const genericCandidate = clean
        .replace(new RegExp(`\\b(dr|dr\.|doctor)\\s+${escapeRegex(docName)}\\b`, 'gi'), '')
        .replace(/\s+/g, ' ')
        .trim();

      return {
        isBranded: true,
        brand: brandToken,
        brandType: 'influencer_doctor',
        confidence: 95,
        genericKeywordCandidate: genericCandidate,
        explanation: `Influencer/Doctor brand pattern detected: "${brandToken}".`
      };
    }
  }

  // Pattern 2: FMCG Trademark Dictionaries
  for (const trademark of TOP_FMCG_TRADEMARKS) {
    if (isBrandWordBoundaryMatch(clean, trademark)) {
      const genericCandidate = stripBrandToken(clean, trademark);
      return {
        isBranded: true,
        brand: trademark.toLowerCase(),
        brandType: 'fmcg_trademark',
        confidence: 98,
        genericKeywordCandidate: genericCandidate,
        explanation: `FMCG trademark detected: "${trademark}".`
      };
    }
  }

  // Pattern 3: Dynamic Discovered Brand Registry
  for (const registeredBrand of DiscoveredBrandRegistry) {
    if (isBrandWordBoundaryMatch(clean, registeredBrand)) {
      const genericCandidate = stripBrandToken(clean, registeredBrand);
      return {
        isBranded: true,
        brand: registeredBrand,
        brandType: 'serp_registered',
        confidence: 90,
        genericKeywordCandidate: genericCandidate,
        explanation: `Dynamic SERP-discovered brand detected: "${registeredBrand}".`
      };
    }
  }

  // Pattern 4: SERP Brand Dominance check if listings passed
  if (options?.serpListings && options.serpListings.length > 0) {
    const top10 = options.serpListings.slice(0, 10);
    const brandSales: Record<string, number> = {};
    let totalSales = 0;

    for (const item of top10) {
      const b = item.brand?.trim().toLowerCase();
      if (b && !GENERIC_COMMERCIAL_TERMS.has(b)) {
        const sales = item.boughtPastMonth ?? item.salesVolume ?? item.revenue ?? 1;
        brandSales[b] = (brandSales[b] || 0) + sales;
        totalSales += sales;
      }
    }

    if (totalSales > 0) {
      for (const [b, sales] of Object.entries(brandSales)) {
        if (sales / totalSales >= 0.60 && isBrandWordBoundaryMatch(clean, b)) {
          const genericCandidate = stripBrandToken(clean, b);
          return {
            isBranded: true,
            brand: b,
            brandType: 'brand_dominance',
            confidence: 92,
            genericKeywordCandidate: genericCandidate,
            explanation: `Brand "${b}" occupies >=60% of market share in top SERP listings.`
          };
        }
      }
    }
  }

  return {
    isBranded: false,
    confidence: 100,
    genericKeywordCandidate: clean
  };
}
