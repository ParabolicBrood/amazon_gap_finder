/**
 * src/services/pathBRegulatoryFilter.ts
 * Amazon Restricted Products, FDA/EPA Compliance & Hazard Classification Guardrails
 */

import { detectBrandInKeyword } from './brandIntelligenceEngine';

export type PathClassification = 'Path B (Conventional Grocery/Hardware/Accessory)' | 'Path A (Dietary Supplement / FDA Gated)';

export interface RegulatoryGateResult {
  classification: PathClassification;
  isPurged: boolean;
  purgeReason?: string;
  remediationGuidance?: string;
  isApprovedSafeFormat: boolean;
  approvedFormatType?: 'Single-Ingredient Culinary/Botanical Powder' | 'Non-Ingestible Hardware & Accessories' | 'Format Innovation Pivot';
}

/**
 * Compliance Dictionaries
 */
export const FDA_MEDICAL_CLAIM_FLAGS = [
  "cure", "treat", "cancer", "diabetes", "weight loss guaranteed", "anti-inflammatory prescription",
  "cortisol", "blood sugar support", "weight loss", "anxiety relief", "liver detox",
  "fat burner", "hormone balance", "adrenal fatigue", "testosterone booster", "thyroid support",
  "anti-aging", "disease cure", "blood pressure"
];

export const RESTRICTED_BOTANICALS_INGREDIENTS = [
  "cbd", "hemp extract", "kava", "ephedra", "synephrine"
];

export const EPA_PESTICIDE_TRIGGERS = [
  "antimicrobial", "antibacterial", "disinfectant", "mold-killing", "repellent", "pesticide"
];

export const HAZARDOUS_GATED_ITEMS = [
  "lithium battery", "lithium ion", "flammable", "butane", "aerosol", "aerosols",
  "glassware", "heavy glass", "fragile glass", "baby car seat", "car seat", "infant car seat"
];

export const TRADEMARKED_BRANDS = [
  "liquid i.v.", "liquid iv", "bloom", "ghia", "alani nu", "stanley", "yeti",
  "hydroflask", "thermoflask", "owala", "ag1", "athletic greens", "vital proteins",
  "nutrafol", "rogaine"
];

export const SAFE_BOTANICAL_POWDERS = [
  "tea", "powder", "matcha", "turmeric", "cinnamon", "ginger", "cocoa", "paprika",
  "spice", "seasoning", "herbal tea", "culinary"
];

export const SAFE_HARDWARE_ACCESSORIES = [
  "organizer", "rack", "holder", "dispenser", "tamper", "frother", "divider", "tray",
  "mount", "hook", "ramp", "perch", "feeder", "mat", "tool", "jig", "wristband"
];

/**
 * Path B Regulatory & Capital Protection Filter
 * Evaluates terms for FDA medical claims, restricted ingredients, EPA pesticide claims, hazmat items, and trademarked brands.
 */
export function evaluatePathBRegulatoryGate(text: string): RegulatoryGateResult {
  const clean = text.toLowerCase().trim();

  // Instant Kill Gate 1: FDA Medical & Disease Claims
  for (const claim of FDA_MEDICAL_CLAIM_FLAGS) {
    if (clean.includes(claim)) {
      return {
        classification: 'Path A (Dietary Supplement / FDA Gated)',
        isPurged: true,
        purgeReason: `Instant Purge Gate: Contains FDA-gated dietary supplement claim "${claim}"`,
        remediationGuidance: 'Avoid disease claims in bullet points. Avoid unapproved structure-function or therapeutic claims to comply with FDA guidelines.',
        isApprovedSafeFormat: false
      };
    }
  }

  // Instant Kill Gate 2: Restricted / Gated Botanicals & Ingredients
  for (const ingredient of RESTRICTED_BOTANICALS_INGREDIENTS) {
    if (clean.includes(ingredient)) {
      return {
        classification: 'Path A (Dietary Supplement / FDA Gated)',
        isPurged: true,
        purgeReason: `Instant Purge Gate: Contains restricted or gated botanical/ingredient "${ingredient}"`,
        remediationGuidance: `Restricted or gated botanical/ingredient (${ingredient}). Regional restrictions apply in UK/DE; requires category approval on Amazon US.`,
        isApprovedSafeFormat: false
      };
    }
  }

  // Instant Kill Gate 3: EPA / Pesticide Trigger Words
  for (const epaTrigger of EPA_PESTICIDE_TRIGGERS) {
    if (clean.includes(epaTrigger)) {
      return {
        classification: 'Path B (Conventional Grocery/Hardware/Accessory)',
        isPurged: true,
        purgeReason: `Instant Purge Gate: Contains EPA pesticide trigger word "${epaTrigger}"`,
        remediationGuidance: 'Requires EPA registration number before listing (Amazon US pesticide gating policy). Avoid pesticidal or anti-microbial claims unless registered with EPA.',
        isApprovedSafeFormat: false
      };
    }
  }

  // Instant Kill Gate 4: Hazardous Goods / Hazmat
  for (const haz of HAZARDOUS_GATED_ITEMS) {
    if (clean.includes(haz)) {
      return {
        classification: 'Path B (Conventional Grocery/Hardware/Accessory)',
        isPurged: true,
        purgeReason: `Instant Purge Gate: Contains hazardous or high-liability item "${haz}"`,
        remediationGuidance: 'Hazmat SDS (Safety Data Sheet) clearance required before inbound Amazon shipping. High liability / Dangerous Goods restricted.',
        isApprovedSafeFormat: false
      };
    }
  }

  // Instant Kill Gate 5: Trademarked brands & Autonomous Brand Detection
  const brandDet = detectBrandInKeyword(clean);
  if (brandDet.isBranded) {
    return {
      classification: 'Path B (Conventional Grocery/Hardware/Accessory)',
      isPurged: true,
      purgeReason: `Instant Purge Gate: Contains trademarked brand token "${brandDet.brand}"`,
      remediationGuidance: 'Trademark violation risk. Remove brand token from title, bullets, and backend search terms to avoid IP enforcement takedown.',
      isApprovedSafeFormat: false
    };
  }

  for (const brand of TRADEMARKED_BRANDS) {
    if (clean.includes(brand)) {
      return {
        classification: 'Path B (Conventional Grocery/Hardware/Accessory)',
        isPurged: true,
        purgeReason: `Instant Purge Gate: Contains trademarked brand token "${brand}"`,
        remediationGuidance: 'Trademark violation risk. Remove brand token from title, bullets, and backend search terms to avoid IP enforcement takedown.',
        isApprovedSafeFormat: false
      };
    }
  }

  // General dietary supplement classification (Path A)
  if (clean.includes("supplement") || clean.includes("capsule") || clean.includes("gummy") || clean.includes("pill") || clean.includes("tincture")) {
    return {
      classification: 'Path A (Dietary Supplement / FDA Gated)',
      isPurged: true,
      purgeReason: `Instant Purge Gate: Classified as Path A Dietary Supplement format (capsule/gummy/pill/tincture)`,
      remediationGuidance: 'Dietary supplement formats require FDA compliance, GMP manufacturing certification, and COA documentation before listing.',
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
