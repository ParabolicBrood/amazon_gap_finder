// src/services/listingOptimizerEngine.ts
// Mathematical 249-byte backend search term sanitizer, Title Formula, and Bullet Point Builder

import { detectCategoryClass } from "./reviewDefectMiningEngine";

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

/**
 * Calculates accurate UTF-8 byte length of a string
 */
export function getUtf8ByteLength(str: string): number {
  return new TextEncoder().encode(str).length;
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

  // Helper to tokenize
  const extractTokens = (text: string) => {
    return text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter(t => t.length > 1);
  };

  extractTokens(existingTitle).forEach(t => existingTokens.add(t));
  existingBullets.forEach(b => extractTokens(b).forEach(t => existingTokens.add(t)));

  const candidateTokens: string[] = [];
  const prohibitedRemoved: string[] = [];
  const omittedTokens: string[] = [];
  const seenInSearchTerms = new Set<string>();

  // Harvest tokens from gap keywords
  for (const kw of gapKeywords) {
    const tokens = extractTokens(kw);
    for (const token of tokens) {
      if (FORBIDDEN_SEARCH_TERMS.has(token)) {
        if (!prohibitedRemoved.includes(token)) prohibitedRemoved.push(token);
        continue;
      }
      if (STOP_WORDS.has(token)) {
        continue;
      }
      if (existingTokens.has(token)) {
        if (!omittedTokens.includes(token)) omittedTokens.push(token);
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
    omittedTokens,
    prohibitedRemoved
  };
}

/**
 * Generates an algorithmic, high-converting Amazon Listing Package
 */
export function buildOptimizedListing(input: ListingOptimizationInput): GeneratedListing {
  const brand = input.brandName || "AURA";
  const core = input.coreKeyword.trim();
  const titleCore = core.charAt(0).toUpperCase() + core.slice(1);
  const catClass = detectCategoryClass(input.productTitle || core, input.category);
  const defaultMat = catClass === 'grocery' ? 'Organic Botanicals' : catClass === 'beauty' ? 'Cold-Pressed Oils' : catClass === 'hardware' ? 'Structural Steel' : 'Premium Grade Material';
  const primaryMaterial = input.materials?.[0] || defaultMat;
  const topGaps = input.gapKeywords.slice(0, 5);

  // Formulate high-relevance title (under 200 chars, mobile optimized in first 80)
  const modifier1 = topGaps[0] ? topGaps[0].replace(core, '').trim() : "Premium";
  const modifier2 = topGaps[1] ? topGaps[1].replace(core, '').trim() : "Upgraded";

  let title = `${brand} ${titleCore} - ${modifier1 ? modifier1.charAt(0).toUpperCase() + modifier1.slice(1) : 'High Performance'} with ${primaryMaterial}`;
  if (modifier2 && title.length + modifier2.length + 15 < 195) {
    title += ` - ${modifier2.charAt(0).toUpperCase() + modifier2.slice(1)} & Ergonomic Design`;
  }
  if (input.targetAudience && title.length + input.targetAudience.length + 12 < 195) {
    title += ` for ${input.targetAudience}`;
  }

  // Mobile cut-off preview
  const mobileTitlePreview = title.slice(0, 80) + (title.length > 80 ? '...' : '');

  let bullets = [];
  let suggestedAplusModules = [];

  if (catClass === 'grocery') {
    bullets = [
      {
        heading: "NITROGEN-FLUSHED FRESHNESS GUARANTEE",
        body: `Packed in individual nitrogen-flushed single-serve stick packs with ${primaryMaterial} to preserve delicate volatile aromas and prevent oxidation bitterness.`,
        fullText: `【NITROGEN-FLUSHED FRESHNESS GUARANTEE】Packed in individual nitrogen-flushed single-serve stick packs with ${primaryMaterial} to preserve delicate volatile aromas and prevent oxidation bitterness.`,
        targetedPainPoint: "42% of customer reviews complain about stale or bitter aftertaste"
      },
      {
        heading: "INSTANT-DISSOLVE MICRO-MILLED FORMULA",
        body: `Specially micro-milled for instant solubility in both hot and cold liquids with zero clumping, grit, or residue at the bottom of your cup.`,
        fullText: `【INSTANT-DISSOLVE MICRO-MILLED FORMULA】Specially micro-milled for instant solubility in both hot and cold liquids with zero clumping, grit, or residue at the bottom of your cup.`,
        targetedPainPoint: "Competitors suffer from stubborn clumping and poor solubility"
      },
      {
        heading: "PLASTIC-FREE CORN-FIBER PYRAMID SACHETS",
        body: `Features 100% plant-based unbleached corn-fiber sachets with ultrasonic seam welds to eliminate microplastic leaching and torn bag mesh.`,
        fullText: `【PLASTIC-FREE CORN-FIBER PYRAMID SACHETS】Features 100% plant-based unbleached corn-fiber sachets with ultrasonic seam welds to eliminate microplastic leaching and torn bag mesh.`,
        targetedPainPoint: "Incumbents use cheap plastic mesh tea bags that tear open"
      },
      {
        heading: "AIRTIGHT UV-BLOCKING STORAGE TIN",
        body: `Comes enclosed in an airtight UV-blocking tin with a double silicone gasket seal to protect ingredients from light and moisture degradation.`,
        fullText: `【AIRTIGHT UV-BLOCKING STORAGE TIN】Comes enclosed in an airtight UV-blocking tin with a double silicone gasket seal to protect ingredients from light and moisture degradation.`,
        targetedPainPoint: "Flimsy competitor zip bags lose freshness after opening"
      },
      {
        heading: "100% PURE & TRANSPARENT SOURCING",
        body: `Backed by third-party lab testing and zero artificial additives. If you are not fully satisfied, our US support team will issue a prompt replacement.`,
        fullText: `【100% PURE & TRANSPARENT SOURCING】Backed by third-party lab testing and zero artificial additives. If you are not fully satisfied, our US support team will issue a prompt replacement.`,
        targetedPainPoint: "Unclear sourcing and unresponsive foreign seller support"
      }
    ];

    suggestedAplusModules = [
      {
        moduleType: "Standard Comparison Table",
        headline: "How Our Pure Formula Compares to Generic Brands",
        description: "Highlight key differentiators: Nitrogen-Flushed vs Bulk Packed, Corn-Fiber vs Plastic Sachets, UV Tin vs Soft Pouch."
      },
      {
        moduleType: "Standard Technical Specs & Sourcing Infographic",
        headline: "Single-Origin Sourcing & Milling Process",
        description: "Visual step-by-step diagram showing micro-milled particle purity and instant dissolution."
      },
      {
        moduleType: "Four Image Highlight Quad",
        headline: "Versatile Daily Enjoyment",
        description: "Showcase hot morning brew, iced afternoon drink, smoothie mix-in, and travel stick packs."
      }
    ];
  } else if (catClass === 'beauty') {
    bullets = [
      {
        heading: "LEAK-PROOF AIRLESS VACUUM PUMP",
        body: `Engineered with an airless vacuum dispenser and dual silicone seals to prevent liquid spills and preserve formula efficacy down to the last drop.`,
        fullText: `【LEAK-PROOF AIRLESS VACUUM PUMP】Engineered with an airless vacuum dispenser and dual silicone seals to prevent liquid spills and preserve formula efficacy down to the last drop.`,
        targetedPainPoint: "38% of reviews complain about leaking pumps in travel bags"
      },
      {
        heading: "100% FRAGRANCE-FREE & NON-GREASY",
        body: `Formulated with ultra-lightweight ${primaryMaterial} that absorbs rapidly without clogging pores, leaving greasy residue, or causing redness.`,
        fullText: `【100% FRAGRANCE-FREE & NON-GREASY】Formulated with ultra-lightweight ${primaryMaterial} that absorbs rapidly without clogging pores, leaving greasy residue, or causing redness.`,
        targetedPainPoint: "Synthetic perfume and heavy petroleum oils in generic products"
      },
      {
        heading: "SHED-PROOF HYPOALLERGENIC BRISTLES",
        body: `Features double-crimped brass ferrules with plush synthetic vegan fibers to guarantee zero bristle shedding during application.`,
        fullText: `【SHED-PROOF HYPOALLERGENIC BRISTLES】Features double-crimped brass ferrules with plush synthetic vegan fibers to guarantee zero bristle shedding during application.`,
        targetedPainPoint: "Cheap application brushes shed bristles on face"
      },
      {
        heading: "TRAVEL-READY SECURE LOCK CAP",
        body: `Includes a protective twist-lock cap sleeve for hassle-free packing in purse, gym tote, or luggage.`,
        fullText: `【TRAVEL-READY SECURE LOCK CAP】Includes a protective twist-lock cap sleeve for hassle-free packing in purse, gym tote, or luggage.`,
        targetedPainPoint: "Accidental pump presses inside travel bags"
      },
      {
        heading: "DERMATOLOGIST APPROVED & RISK-FREE",
        body: `Backed by 100% US-based customer support with detailed patch-test instructions included.`,
        fullText: `【DERMATOLOGIST APPROVED & RISK-FREE】Backed by 100% US-based customer support with detailed patch-test instructions included.`,
        targetedPainPoint: "Lack of skin sensitivity guidance and poor support"
      }
    ];

    suggestedAplusModules = [
      {
        moduleType: "Standard Comparison Table",
        headline: "Professional Formula Comparison",
        description: "Compare Airless Pump vs Dip Tube, Fragrance-Free vs Synthetic Fragrance, Non-Greasy vs Heavy Oils."
      },
      {
        moduleType: "Standard Technical Specs",
        headline: "Dermatological Ingredient Breakdown",
        description: "Infographic detailing clean botanical ingredients and skin barrier absorption."
      },
      {
        moduleType: "Four Image Highlight Quad",
        headline: "Seamless Daily Routine",
        description: "Showcase morning application, evening routine, travel touch-ups, and patch testing."
      }
    ];
  } else if (catClass === 'hardware') {
    bullets = [
      {
        heading: "REINFORCED STEEL WELD CONSTRUCTION",
        body: `Engineered with heavy-duty ${primaryMaterial} and full-penetration robotic welds to eliminate joint cracking under maximum load torque.`,
        fullText: `【REINFORCED STEEL WELD CONSTRUCTION】Engineered with heavy-duty ${primaryMaterial} and full-penetration robotic welds to eliminate joint cracking under maximum load torque.`,
        targetedPainPoint: "44% of 1-star reviews cite snapped joint welds and stripped screws"
      },
      {
        heading: "HARDENED CR-V TOOL KIT INCLUDED",
        body: `Comes complete with precision-machined CR-V hex keys and mounting hardware designed for non-strip installation.`,
        fullText: `【HARDENED CR-V TOOL KIT INCLUDED】Comes complete with precision-machined CR-V hex keys and mounting hardware designed for non-strip installation.`,
        targetedPainPoint: "Soft cheap hex wrenches rounding off during assembly"
      },
      {
        heading: "LASER-CUT ALIGNMENT & DEBURRED EDGES",
        body: `Feature CNC laser-cut mounting holes and automated vibratory deburring to ensure smooth handling with zero sharp burrs.`,
        fullText: `【LASER-CUT ALIGNMENT & DEBURRED EDGES】Feature CNC laser-cut mounting holes and automated vibratory deburring to ensure smooth handling with zero sharp burrs.`,
        targetedPainPoint: "Misaligned mounting holes and sharp metal burrs"
      },
      {
        heading: "HEAVY-DUTY COMPARTMENTALIZED STORAGE TRAY",
        body: `Includes dedicated organizer tray and rigid protective box to ensure hardware components never spill or rust during shipping.`,
        fullText: `【HEAVY-DUTY COMPARTMENTALIZED STORAGE TRAY】Includes dedicated organizer tray and rigid protective box to ensure hardware components never spill or rust during shipping.`,
        targetedPainPoint: "Loose parts arriving lost or damaged in flimsy polybags"
      },
      {
        heading: "LIFETIME INDUSTRIAL GUARANTEE",
        body: `Built to withstand rigorous shop conditions. Backed by lifetime replacement support from our US customer team.`,
        fullText: `【LIFETIME INDUSTRIAL GUARANTEE】Built to withstand rigorous shop conditions. Backed by lifetime replacement support from our US customer team.`,
        targetedPainPoint: "Fragile consumer-grade tools failing in jobsite environments"
      }
    ];

    suggestedAplusModules = [
      {
        moduleType: "Standard Comparison Table",
        headline: "Industrial Heavy-Duty vs Generic Tools",
        description: "Compare Robotic Welds vs Spot Welds, Grade 12.9 Screws vs Soft Hardware, Deburred Finish vs Rough Burrs."
      },
      {
        moduleType: "Standard Technical Specs & Exploded View",
        headline: "Structural Load & Material Specs",
        description: "Technical diagram highlighting steel wall thickness, weld penetration, and torque ratings."
      },
      {
        moduleType: "Four Image Highlight Quad",
        headline: "Jobsite Versatility",
        description: "Showcase workshop setup, field maintenance, precision mounting, and organized storage."
      }
    ];
  } else {
    // General / Home & Kitchen Fallback
    bullets = [
      {
        heading: "REINFORCED HIGH-IMPACT CONSTRUCTION",
        body: `Built with premium ${primaryMaterial} and internal reinforcement ribs to prevent cracking, bending, or snapping during daily use.`,
        fullText: `【REINFORCED HIGH-IMPACT CONSTRUCTION】Built with premium ${primaryMaterial} and internal reinforcement ribs to prevent cracking, bending, or snapping during daily use.`,
        targetedPainPoint: "40% of reviews complain about fragile materials snapping"
      },
      {
        heading: "ERGONOMIC ANTI-SLIP TACTILE FINISH",
        body: `Features a micro-textured matte finish with smooth beveling for comfortable, secure handling even when hands are damp.`,
        fullText: `【ERGONOMIC ANTI-SLIP TACTILE FINISH】Features a micro-textured matte finish with smooth beveling for comfortable, secure handling even when hands are damp.`,
        targetedPainPoint: "Competitors are slippery and uncomfortable to hold"
      },
      {
        heading: "COMPLETE PROTECTIVE BUNDLE",
        body: `Includes a protective carrying sleeve and full-color user guide to keep your equipment organized and scratch-free.`,
        fullText: `【COMPLETE PROTECTIVE BUNDLE】Includes a protective carrying sleeve and full-color user guide to keep your equipment organized and scratch-free.`,
        targetedPainPoint: "Arrives in unbranded cardboard without protective pouch"
      },
      {
        heading: "EASY TO CLEAN & DISHWASHER SAFE",
        body: `Designed with seamless wipeable surfaces that eliminate hard-to-clean crevices and resist staining or odors.`,
        fullText: `【EASY TO CLEAN & DISHWASHER SAFE】Designed with seamless wipeable surfaces that eliminate hard-to-clean crevices and resist staining or odors.`,
        targetedPainPoint: "Hard to clean crevices and lingering smells"
      },
      {
        heading: "SATISFACTION & REPLACEMENT POLICY",
        body: `Backed by 100% US-based customer care. If anything fails, we replace it immediately with zero hassle.`,
        fullText: `【SATISFACTION & REPLACEMENT POLICY】Backed by 100% US-based customer care. If anything fails, we replace it immediately with zero hassle.`,
        targetedPainPoint: "Unresponsive seller support"
      }
    ];

    suggestedAplusModules = [
      {
        moduleType: "Standard Comparison Table",
        headline: "How We Compare Against Competitors",
        description: "Feature key comparison points: Reinforced Build vs Cheap Plastic, Anti-Slip Finish vs Slippery Grip, Storage Sleeve Included."
      },
      {
        moduleType: "Standard Technical Specs",
        headline: "Product Engineering Breakdown",
        description: "Detailed visual render showing internal reinforcement and material purity."
      },
      {
        moduleType: "Four Image Highlight Quad",
        headline: "Daily Versatility",
        description: "Showcase home, office, travel, and easy storage use-cases."
      }
    ];
  }

  const bulletTexts = bullets.map(b => b.fullText);

  // Generate 249-byte Backend Search Terms
  const backend = generateSanitizedBackendSearchTerms(
    input.gapKeywords,
    title,
    bulletTexts,
    249
  );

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
