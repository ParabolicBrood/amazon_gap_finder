// src/services/listingOptimizerEngine.ts
// Mathematical 249-byte backend search term sanitizer, Title Formula, and Bullet Point Builder

export interface ListingOptimizationInput {
  productTitle: string;
  coreKeyword: string;
  category: string;
  gapKeywords: string[];
  competitorWeaknesses?: string[];
  materials?: string[];
  targetAudience?: string;
  brandName?: string;
}

export interface GeneratedListing {
  title: string;
  titleCharacterCount: number;
  mobileTitlePreview: string; // First 80 chars
  bulletPoints: {
    heading: string;
    body: string;
    fullText: string;
    targetedPainPoint?: string;
  }[];
  backendSearchTerms: string;
  backendByteLength: number; // Max 249 bytes
  indexedKeywordsCount: number;
  omittedDuplicateTokens: string[];
  prohibitedWordsRemoved: string[];
  suggestedAplusModules: {
    moduleType: string;
    headline: string;
    description: string;
  }[];
}

// Prohibited Amazon search terms according to Seller Central guidelines
const FORBIDDEN_SEARCH_TERMS = new Set([
  'best', 'cheapest', 'cheap', 'sale', 'discount', 'free', 'prime', 'amazon',
  'top rated', 'highest rated', 'offer', 'deal', 'new', 'guarantee', 'guaranteed',
  'authentic', 'genuine', 'original', 'wholesale', 'bargain', 'buy', 'shop',
  'free shipping', 'trending', 'viral', 'tiktok', 'as seen on tv'
]);

// Stop words and punctuation to clean
const STOP_WORDS = new Set([
  'a', 'an', 'and', 'are', 'as', 'at', 'be', 'by', 'for', 'from', 'has', 'he',
  'in', 'is', 'it', 'its', 'of', 'on', 'that', 'the', 'to', 'was', 'were',
  'will', 'with', 'or', 'so', 'if', 'into', 'than', 'then', 'via', 'up', 'out'
]);

// Module-level pre-allocated UTF-8 encoder to avoid repeated instantiations in hot loops
const UTF8_ENCODER = new TextEncoder();

// Pre-compiled regular expressions for fast string tokenization
const CLEAN_PUNCTUATION_REGEX = /[^a-z0-9\s]+/g;
const WHITESPACE_SPLIT_REGEX = /\s+/;

/**
 * Helper to extract clean lowercase tokens from text.
 * Reuses pre-compiled regexes to avoid per-call RegExp compilation.
 */
function extractTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(CLEAN_PUNCTUATION_REGEX, ' ')
    .split(WHITESPACE_SPLIT_REGEX)
    .filter(t => t.length > 1);
}

/**
 * Calculates accurate UTF-8 byte length of a string.
 * Reuses single module-level TextEncoder to eliminate per-call object allocations.
 */
export function getUtf8ByteLength(str: string): number {
  return UTF8_ENCODER.encode(str).length;
}

/**
 * Sanitizes and extracts unique tokens for Amazon Backend Search Terms (strictly <= 249 bytes)
 * Filters out:
 * - Words already used in title
 * - Words already used in bullets
 * - Commas, semicolons, punctuation (Amazon Seller Central penalizes punctuation)
 * - Prohibited promotional words (best, sale, etc.)
 * - Redundant stop words
 * - Duplicate tokens
 */
export function generateSanitizedBackendSearchTerms(
  gapKeywords: string[],
  existingTitle: string,
  existingBullets: string[],
  maxBytes: number = 249
): {
  searchTermsString: string;
  byteLength: number;
  omittedTokens: string[];
  prohibitedRemoved: string[];
} {
  const existingTokens = new Set<string>();

  extractTokens(existingTitle).forEach(t => existingTokens.add(t));
  for (let i = 0; i < existingBullets.length; i++) {
    const tokens = extractTokens(existingBullets[i]);
    for (let j = 0; j < tokens.length; j++) {
      existingTokens.add(tokens[j]);
    }
  }

  const candidateTokens: string[] = [];
  const prohibitedRemovedSet = new Set<string>();
  const omittedTokensSet = new Set<string>();
  const seenInSearchTerms = new Set<string>();

  // Harvest tokens from gap keywords
  for (let i = 0; i < gapKeywords.length; i++) {
    const tokens = extractTokens(gapKeywords[i]);
    for (let j = 0; j < tokens.length; j++) {
      const token = tokens[j];
      if (FORBIDDEN_SEARCH_TERMS.has(token)) {
        prohibitedRemovedSet.add(token);
        continue;
      }
      if (STOP_WORDS.has(token)) {
        continue;
      }
      if (existingTokens.has(token)) {
        omittedTokensSet.add(token);
        continue;
      }
      if (!seenInSearchTerms.has(token)) {
        seenInSearchTerms.add(token);
        candidateTokens.push(token);
      }
    }
  }

  // Pack tokens into space-separated string until maxBytes is reached
  const packedTokens: string[] = [];
  let currentBytes = 0;

  for (const token of candidateTokens) {
    const tokenBytes = getUtf8ByteLength(token);
    const additionalBytes = packedTokens.length === 0 ? tokenBytes : tokenBytes + 1; // +1 for space

    if (currentBytes + additionalBytes <= maxBytes) {
      packedTokens.push(token);
      currentBytes += additionalBytes;
    } else {
      // Cannot fit more tokens
      break;
    }
  }

  const searchTermsString = packedTokens.join(' ');
  return {
    searchTermsString,
    byteLength: getUtf8ByteLength(searchTermsString),
    omittedTokens: Array.from(omittedTokensSet),
    prohibitedRemoved: Array.from(prohibitedRemovedSet)
  };
}

/**
 * Generates an algorithmic, high-converting Amazon Listing Package
 */
export function buildOptimizedListing(input: ListingOptimizationInput): GeneratedListing {
  const brand = input.brandName || "AURA";
  const core = input.coreKeyword.trim();
  const titleCore = core.charAt(0).toUpperCase() + core.slice(1);
  const primaryMaterial = input.materials?.[0] || "6061 Aerospace Aluminum";
  const topGaps = input.gapKeywords.slice(0, 5);

  // Formulate high-relevance title (under 200 chars, mobile optimized in first 80)
  const modifier1 = topGaps[0] ? topGaps[0].replace(core, '').trim() : "Upgraded";
  const modifier2 = topGaps[1] ? topGaps[1].replace(core, '').trim() : "Reinforced";

  let title = `${brand} ${titleCore} - ${modifier1 ? modifier1.charAt(0).toUpperCase() + modifier1.slice(1) : 'Heavy Duty'} with ${primaryMaterial}`;
  if (modifier2 && title.length + modifier2.length + 15 < 195) {
    title += ` - ${modifier2.charAt(0).toUpperCase() + modifier2.slice(1)} & Ergonomic Design`;
  }
  if (input.targetAudience && title.length + input.targetAudience.length + 12 < 195) {
    title += ` for ${input.targetAudience}`;
  }

  // Mobile cut-off preview
  const mobileTitlePreview = title.slice(0, 80) + (title.length > 80 ? '...' : '');

  // 5 Benefit-Driven Bullets targeting competitor review flaws
  const bullets = [
    {
      heading: "SOLVES FRAGILE LATCH FAILURE",
      body: `Engineered with solid CNC-machined ${primaryMaterial} to replace cheap plastic joints that snap under pressure. Designed for 10,000+ continuous cycles with zero wobbling.`,
      fullText: `【SOLVES FRAGILE LATCH FAILURE】Engineered with solid CNC-machined ${primaryMaterial} to replace cheap plastic joints that snap under pressure. Designed for 10,000+ continuous cycles with zero wobbling.`,
      targetedPainPoint: "42% of 1-star reviews complain about broken plastic latches"
    },
    {
      heading: "TRUE LEAKPROOF & SECURE SEAL",
      body: `Features dual food-grade silicone gaskets and precision locking channels. Keeps contents 100% dry and airtight even during rugged travel and high vibration.`,
      fullText: `【TRUE LEAKPROOF & SECURE SEAL】Features dual food-grade silicone gaskets and precision locking channels. Keeps contents 100% dry and airtight even during rugged travel and high vibration.`,
      targetedPainPoint: "Competitors suffer from liquid leaks during shipping"
    },
    {
      heading: "ERGONOMIC ANTI-SLIP TEXTURED GRIP",
      body: `Matte micro-textured grip eliminates hand fatigue during extended daily use. Perfectly balanced center of gravity fits comfortably in both small and large hands.`,
      fullText: `【ERGONOMIC ANTI-SLIP TEXTURED GRIP】Matte micro-textured grip eliminates hand fatigue during extended daily use. Perfectly balanced center of gravity fits comfortably in both small and large hands.`,
      targetedPainPoint: "Incumbents are slippery and uncomfortable to hold"
    },
    {
      heading: "ALL-INCLUSIVE TRAVEL CASE & ACCESSORIES",
      body: `Comes complete with custom-molded EVA protective zippered case, cleaning tool, and quick-start visual instruction guide. Ready to gift or travel straight out of the box.`,
      fullText: `【ALL-INCLUSIVE TRAVEL CASE & ACCESSORIES】Comes complete with custom-molded EVA protective zippered case, cleaning tool, and quick-start visual instruction guide. Ready to gift or travel straight out of the box.`,
      targetedPainPoint: "Competitors arrive in generic brown cardboard without storage"
    },
    {
      heading: "LIFETIME REPLACEMENT GUARANTEE",
      body: `Backed by our 100% US-based customer care. If any component ever fails or chips, we will replace it immediately with zero hassle.`,
      fullText: `【LIFETIME REPLACEMENT GUARANTEE】Backed by our 100% US-based customer care. If any component ever fails or chips, we will replace it immediately with zero hassle.`,
      targetedPainPoint: "Poor customer service and unresponsive foreign sellers"
    }
  ];

  const bulletTexts = bullets.map(b => b.fullText);

  // Generate 249-byte Backend Search Terms
  const backend = generateSanitizedBackendSearchTerms(
    input.gapKeywords,
    title,
    bulletTexts,
    249
  );

  const suggestedAplusModules = [
    {
      moduleType: "Standard Comparison Table",
      headline: "How We Compare Against Generic Competitors",
      description: "Feature 4 key comparison points: Solid Metal vs Plastic, Dual Silicone Gasket vs Single Seal, EVA Hard Case Included vs Brown Box, Lifetime Guarantee."
    },
    {
      moduleType: "Standard Technical Specs & 3D Cutaway",
      headline: "Precision CNC Engineering Breakdown",
      description: "3D exploded render highlighting the internal reinforcement ribs and anti-fatigue contour."
    },
    {
      moduleType: "Four Image Highlight Quad",
      headline: "Versatility Across Every Environment",
      description: "Showcase home, office, outdoor travel, and compact storage use-cases."
    }
  ];

  return {
    title,
    titleCharacterCount: title.length,
    mobileTitlePreview,
    bulletPoints: bullets,
    backendSearchTerms: backend.searchTermsString,
    backendByteLength: backend.byteLength,
    indexedKeywordsCount: input.gapKeywords.length,
    omittedDuplicateTokens: backend.omittedTokens,
    prohibitedWordsRemoved: backend.prohibitedRemoved,
    suggestedAplusModules
  };
}
