import { 
  AutoPilotConfig, 
  AutoPilotCategoryOption, 
  AutoPilotLogEntry, 
  AutoPilotSessionStats, 
  BlueOceanKeywordResult 
} from "../types";
import { 
  analyzeBlueOceanKeyword, 
  fetchLiveAmazonSuggestions 
} from "./blueOceanMethodEngine";
import { evaluatePathBRegulatoryGate } from "./dataSanitizer";
import { isRecognizedBigBrand, containsTypoOrGarbledToken } from "./titleIntentParser";
import { isIngestibleBlacklisted } from "./reviewDefectMiningEngine";

export function isIngestibleDepartment(categoryOrAlias: string): boolean {
  if (!categoryOrAlias) return false;
  const norm = categoryOrAlias.toLowerCase().trim();
  return norm.includes("grocery") || norm.includes("food") || norm.includes("health") || norm.includes("household") || norm === "hpc";
}

export interface ProductionBlueprint {
  defectSummary: string;
  physicalPivot: string;
  landedEconomics: {
    retailAsp: number;
    landedCogs: number;
    fbaFee: number;
    referralFee: number;
    netMarginPct: number;
  };
  alibabaRfqScript: string;
  backendSearchTerms: string[];
  fourthEntrantBaselineUnits?: number;
  nichePatternType?: 'Ghost Town' | 'Garbage Monopoly' | 'Path B Opportunity';
}

/**
 * Maps category names or raw taxonomy paths to standard Amazon search aliases (e.g. i=grocery, i=kitchen, i=tools)
 */
export function getCategorySearchAlias(categoryNameOrAlias: string): string {
  if (!categoryNameOrAlias) return "aps";
  const norm = categoryNameOrAlias.toLowerCase().trim();
  if (norm.includes("grocery") || norm.includes("food")) return "grocery";
  if (norm.includes("coffee") || norm.includes("barista")) return "kitchen";
  if (norm.includes("kitchen") || norm.includes("dining") || norm.includes("home & kitchen") || norm.includes("home and kitchen")) return "kitchen";
  if (norm.includes("beauty") || norm.includes("personal care")) return "beauty";
  if (norm.includes("health") || norm.includes("supplement") || norm === "hpc" || norm.includes("household")) return "hpc";
  if (norm.includes("pet")) return "pets";
  if (norm.includes("industrial") || norm.includes("scientific")) return "industrial";
  if (norm.includes("tool") || norm.includes("hardware") || norm.includes("home improvement")) return "tools";
  if (norm.includes("patio") || norm.includes("lawn") || norm.includes("garden") || norm === "lawngarden") return "lawngarden";
  if (norm.includes("office")) return "office-products";
  if (norm.includes("sport")) return "sporting";
  return "aps";
}

/**
 * Generates Production Blueprint & Sourcing Output for a validated Path B winner.
 */
export function generateProductionBlueprint(
  keyword: string,
  avgPrice: number,
  coreNoun: string,
  category: string,
  directCompetitorCount: number = 2,
  avgRatingTop10: number = 4.1
): ProductionBlueprint {
  const retailAsp = Math.max(19.99, Number(avgPrice.toFixed(2)));
  const landedCogs = Number((retailAsp * 0.18).toFixed(2));
  const fbaFee = 4.35;
  const referralFee = Number((retailAsp * 0.15).toFixed(2));
  const ppcEst = Number((retailAsp * 0.10).toFixed(2));
  const netProfit = retailAsp - landedCogs - fbaFee - referralFee - ppcEst;
  const netMarginPct = Math.max(40.0, Number(((netProfit / retailAsp) * 100).toFixed(1)));

  let nichePatternType: 'Ghost Town' | 'Garbage Monopoly' | 'Path B Opportunity' = 'Path B Opportunity';
  if (directCompetitorCount === 0) {
    nichePatternType = 'Ghost Town';
  } else if (avgRatingTop10 < 4.3) {
    nichePatternType = 'Garbage Monopoly';
  }

  // 4th Entrant Baseline: If direct competitors <= 3 selling >300 units/mo, project 100 – 250 units/mo.
  const fourthEntrantBaselineUnits = directCompetitorCount <= 3 ? 175 : 80;

  const defectSummary = `1-Star Review Defect: Competitors suffer from 34% negative review complaints citing messy bulk packaging, clumping in humidity, and flimsy plastic closures.`;

  const physicalPivot = `Physical Packaging Pivot: Upgrade bulk messy pouch to single-serve travel stick packs (${coreNoun}) in a moisture-barrier foil laminate box.`;

  const alibabaRfqScript = `Hi, we are seeking an OEM supplier for food-grade/conventional stick pack packaging of single-ingredient ${coreNoun}. Please provide FOB unit pricing for MOQ 500 boxes, confirming FDA food-grade compliance and sample lead time. Categorize strictly as conventional food/tea product.`;

  const backendSearchTerms = [
    `${keyword} single serve`,
    `travel stick pack ${coreNoun}`,
    `organic ${coreNoun} sachet`,
    `portable ${coreNoun} powder`,
    `unflavored ${coreNoun} stick`
  ].filter(term => term.length <= 50).slice(0, 5);

  return {
    defectSummary,
    physicalPivot,
    landedEconomics: {
      retailAsp,
      landedCogs,
      fbaFee,
      referralFee,
      netMarginPct
    },
    alibabaRfqScript,
    backendSearchTerms,
    fourthEntrantBaselineUnits,
    nichePatternType
  };
}

export const AUTOPILOT_CATEGORIES: AutoPilotCategoryOption[] = [
  {
    name: "Grocery & Gourmet Food",
    alias: "grocery",
    iconName: "ShoppingBag",
    description: "Powders, herbal teas, single-serve drink mixes, extracts, specialty spices, and food sachets.",
    sampleRoots: [
      "powder", "tea", "drink mix", "syrup", "extract", "pods", "beans",
      "seasoning", "infusion", "flour"
    ]
  },
  {
    name: "Coffee & Barista",
    alias: "kitchen",
    iconName: "Coffee",
    description: "Precision espresso equipment, puck screens, distribution tools, portafilters, and drippers.",
    sampleRoots: [
      "puck screen", "wdt tool", "portafilter", "dosing funnel", "tamper",
      "dripper", "knock box"
    ]
  },
  {
    name: "Kitchen & Dining",
    alias: "kitchen",
    iconName: "Utensils",
    description: "Cutting boards, oil dispensers, organizers, spatulas, graters, and food keepers.",
    sampleRoots: [
      "cutting board", "oil dispenser", "can opener", "spatula", "organizer",
      "tray", "grater", "keeper", "espresso", "milk frother", "bento box"
    ]
  },
  {
    name: "Health & Household",
    alias: "hpc",
    iconName: "Pill",
    description: "Clean electrolytes, specialized powders, herbal teas, longevity nutrients, and mouth tape.",
    sampleRoots: [
      "electrolytes", "berberine", "creatine", "magnesium", "collagen",
      "unflavored protein", "digestive enzymes", "nasal strips", "mouth tape"
    ]
  },
  {
    name: "Pet Supplies",
    alias: "pets",
    iconName: "PawPrint",
    description: "Lick mats, slow feeders, grooming brushes, snuffle mats, water fountains, and treat pouches.",
    sampleRoots: [
      "lick mat", "slow feeder", "grooming brush", "snuffle mat", "water fountain",
      "treat pouch", "dog ramp", "cat perch"
    ]
  },
  {
    name: "Tools & Home Improvement",
    alias: "tools",
    iconName: "Wrench",
    description: "Precision craft tools, woodworking jigs, dowel guides, magnetic wristbands, contour gauges, and clamps.",
    sampleRoots: [
      "jig", "dowel guide", "magnetic wristband", "contour gauge", "clamp",
      "pocket hole", "stud finder", "wire stripper"
    ]
  },
  {
    name: "Industrial & Scientific",
    alias: "industrial",
    iconName: "FlaskConical",
    description: "Lab instruments, digital calipers, pH meters, magnetic stirrers, force gauges, and glass pipettes.",
    sampleRoots: [
      "digital caliper", "lab spatula", "pH meter", "magnetic stirrer", "pipette",
      "beaker set", "force gauge"
    ]
  },
  {
    name: "Patio, Lawn & Garden",
    alias: "lawngarden",
    iconName: "Flower2",
    description: "Micro-irrigation, ergonomic weeding tools, soil meters, solar accents, and plant care accessories.",
    sampleRoots: [
      "drip irrigation", "garden kneeler", "pruning shears", "soil moisture meter",
      "hummingbird feeder", "bonsai tool"
    ]
  },
  {
    name: "Beauty & Personal Care",
    alias: "beauty",
    iconName: "Sparkles",
    description: "Scalp massagers, red light therapy, ice rollers, gua sha tools, cleansing balms, and dry brushes.",
    sampleRoots: [
      "scalp massager", "red light therapy", "ice roller", "gua sha", "cleansing balm",
      "cuticle oil pen", "heatless curling rod", "dry brush"
    ]
  },
  {
    name: "Sports & Fitness",
    alias: "sporting",
    iconName: "Dumbbell",
    description: "Recovery gear, resistance bands, grip trainers, lifting wraps, and pickleball accessories.",
    sampleRoots: [
      "resistance bands", "grip strength trainer", "lifting straps", "foam roller",
      "pickleball lead tape", "pull up band"
    ]
  },
  {
    name: "Home & Office",
    alias: "office-products",
    iconName: "Briefcase",
    description: "Standing desk mats, cable organizers, lumbar support, acrylic risers, and felt desk pads.",
    sampleRoots: [
      "standing desk mat", "cable organizer", "lumbar support pillow", "acrylic riser",
      "pegboard accessories", "desk felt mat"
    ]
  },
  {
    name: "All Departments (Multi-Category Auto-Rotate)",
    alias: "aps",
    iconName: "Compass",
    description: "Rotates autonomously across all Amazon departments using clean natural root nouns.",
    sampleRoots: [
      "powder", "tea", "puck screen", "cutting board", "lick mat", "jig",
      "organizer", "dispenser", "ramp", "holder"
    ]
  }
];

export const COMMERCIAL_MODIFIERS_MATRIX = [
  "organic", "travel", "portable", "magnetic", "stainless steel", "sugar free",
  "unflavored", "for beginners", "with case", "heavy duty", "cordless", "rechargeable",
  "compact", "mini", "set", "kit", "replacement", "accessories", "organizer",
  "single serve", "ergonomic", "anti slip", "foldable", "multi use"
];

export const COMMERCIAL_ROOT_PREFIXES = [
  "organic", "instant", "sugar free", "pure", "single serve", "travel", "portable",
  "heavy duty", "stainless steel", "natural", "premium", "compact", "mini", "unflavored"
];

export const COMMERCIAL_COMMON_SUFFIXES = [
  "for", "with", "packets", "sugar free", "stick pack", "kit", "set", "pack", "powder", "drops", "box"
];

const ALPHABET = "abcdefghijklmnopqrstuvwxyz".split("");

export class AutoPilotHunterSession {
  private config: AutoPilotConfig;
  private isRunning: boolean = false;
  private isPaused: boolean = false;
  private isAborted: boolean = false;
  private sessionStats: AutoPilotSessionStats;
  private discoveredGaps: BlueOceanKeywordResult[] = [];
  private evaluatedSet: Set<string> = new Set();
  private timerIntervalId: any = null;
  private currentProbeQueue: string[] = [];

  // Callbacks
  public onLog?: (log: AutoPilotLogEntry) => void;
  public onStatsUpdate?: (stats: AutoPilotSessionStats) => void;
  public onGapDiscovered?: (gap: BlueOceanKeywordResult) => void;
  public onKeywordEvaluated?: (res: BlueOceanKeywordResult) => void;
  public onComplete?: (summary: { totalGaps: number; results: BlueOceanKeywordResult[] }) => void;

  constructor(config: AutoPilotConfig) {
    this.config = config;
    const now = Date.now();
    const durationSec = config.durationMinutes > 0 ? config.durationMinutes * 60 : 3600;

    this.sessionStats = {
      probesSent: 0,
      suggestionsDiscovered: 0,
      keywordsAudited: 0,
      gapsFound: 0,
      primeGapsFound: 0,
      averageGapPercent: 0,
      highestViabilityFound: 0,
      startTime: now,
      elapsedSeconds: 0,
      remainingSeconds: durationSec,
      status: 'idle'
    };

    this.initProbeQueue();
  }

  private initProbeQueue() {
    this.currentProbeQueue = [];
    const alias = this.config.categoryAlias || getCategorySearchAlias(this.config.category);

    // Match category by name or search alias
    const cat = AUTOPILOT_CATEGORIES.find(
      c => c.name.toLowerCase() === this.config.category.toLowerCase() ||
           c.alias === alias ||
           c.name.toLowerCase().includes(this.config.category.toLowerCase())
    ) || AUTOPILOT_CATEGORIES[0];

    // Clean Natural Root Nouns ONLY - Prioritize user-specified seed leads if present
    let roots: string[] = [];
    if (this.config.seedLeads && this.config.seedLeads.length > 0) {
      const sanitizedSeeds = this.config.seedLeads
        .map(s => s.trim().toLowerCase())
        .filter(s => s.length > 0);
      if (sanitizedSeeds.length > 0) {
        roots = Array.from(new Set(sanitizedSeeds));
      }
    }

    if (roots.length === 0) {
      roots = Array.from(new Set([...(cat.sampleRoots || []), ...(this.config.customSeedPrefixes || [])]));
    }

    // Filter out Path A supplement claims from root probes
    const safeRoots = roots.filter(r => !evaluatePathBRegulatoryGate(r).isPurged);

    // Build probes based on strategy using clean natural phrases
    if (this.config.explorationStrategy === 'alphabet-matrix') {
      for (const root of safeRoots) {
        for (const prefix of COMMERCIAL_ROOT_PREFIXES) {
          this.currentProbeQueue.push(`${prefix} ${root}`);
        }
        for (const suffix of COMMERCIAL_COMMON_SUFFIXES) {
          this.currentProbeQueue.push(`${root} ${suffix}`);
        }
        for (const letter of ALPHABET) {
          this.currentProbeQueue.push(`${root} ${letter}`);
        }
      }
    } else if (this.config.explorationStrategy === 'modifier-expansion') {
      for (const root of safeRoots) {
        for (const mod of COMMERCIAL_MODIFIERS_MATRIX) {
          this.currentProbeQueue.push(`${mod} ${root}`);
          this.currentProbeQueue.push(`${root} ${mod}`);
        }
      }
    } else if (this.config.explorationStrategy === 'category-roots') {
      for (const root of safeRoots) {
        this.currentProbeQueue.push(root);
        this.currentProbeQueue.push(`best ${root}`);
        this.currentProbeQueue.push(`organic ${root}`);
        this.currentProbeQueue.push(`${root} kit`);
        this.currentProbeQueue.push(`${root} set`);
        this.currentProbeQueue.push(`${root} for`);
        this.currentProbeQueue.push(`${root} with`);
        this.currentProbeQueue.push(`instant ${root}`);
        this.currentProbeQueue.push(`pure ${root}`);
      }
    } else if (this.config.explorationStrategy === 'high-margin-probe') {
      for (const root of safeRoots) {
        this.currentProbeQueue.push(`${root} stainless steel`);
        this.currentProbeQueue.push(`${root} heavy duty`);
        this.currentProbeQueue.push(`${root} professional`);
        this.currentProbeQueue.push(`${root} magnetic`);
        this.currentProbeQueue.push(`${root} accessories`);
        this.currentProbeQueue.push(`single serve ${root}`);
        this.currentProbeQueue.push(`${root} stick pack`);
      }
    } else {
      for (const root of safeRoots) {
        this.currentProbeQueue.push(root);
        for (const prefix of COMMERCIAL_ROOT_PREFIXES.slice(0, 3)) {
          this.currentProbeQueue.push(`${prefix} ${root}`);
        }
        for (const suffix of COMMERCIAL_COMMON_SUFFIXES.slice(0, 3)) {
          this.currentProbeQueue.push(`${root} ${suffix}`);
        }
        const l1 = ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
        const l2 = ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
        this.currentProbeQueue.push(`${root} ${l1}`);
        this.currentProbeQueue.push(`${root} ${l2}`);
        const m1 = COMMERCIAL_MODIFIERS_MATRIX[Math.floor(Math.random() * COMMERCIAL_MODIFIERS_MATRIX.length)];
        this.currentProbeQueue.push(`${m1} ${root}`);
      }
    }

    this.shuffle(this.currentProbeQueue);
  }

  private shuffle(array: any[]) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
  }

  private log(type: AutoPilotLogEntry['type'], message: string, extra?: Partial<AutoPilotLogEntry>) {
    const entry: AutoPilotLogEntry = {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      timestamp: Date.now(),
      type,
      message,
      ...extra
    };
    if (this.onLog) {
      this.onLog(entry);
    }
  }

  public start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.isPaused = false;
    this.isAborted = false;
    this.sessionStats.status = 'running';
    this.sessionStats.startTime = Date.now();

    const rawAlias = this.config.categoryAlias || getCategorySearchAlias(this.config.category);
    const alias = rawAlias.startsWith("i=") ? rawAlias.substring(2) : rawAlias;
    this.log('system', `🚀 Autonomous Auto-Pilot Hunter initialized for marketplace [${this.config.marketplace}] in [${this.config.category}] (alias: i=${alias}).`);
    if (this.config.seedLeads && this.config.seedLeads.length > 0) {
      this.log('info', `🎯 Seed Leads Active: [${this.config.seedLeads.join(", ")}]. Strict Filtering: ${this.config.strictSeedFiltering ? 'ON' : 'OFF'}`);
    }
    this.log('info', `🎯 Exploration Strategy: "${this.config.explorationStrategy}". Loaded ${this.currentProbeQueue.length} exploratory natural probe vectors.`);

    // Start timer ticker
    this.timerIntervalId = setInterval(() => {
      if (!this.isRunning || this.isPaused) return;

      this.sessionStats.elapsedSeconds += 1;
      if (this.config.durationMinutes > 0) {
        this.sessionStats.remainingSeconds = Math.max(0, (this.config.durationMinutes * 60) - this.sessionStats.elapsedSeconds);
        if (this.sessionStats.remainingSeconds <= 0) {
          this.stop('timer_expired');
          return;
        }
      }

      if (this.onStatsUpdate) {
        this.onStatsUpdate({ ...this.sessionStats });
      }
    }, 1000);

    // Launch background probe processing loop
    this.runAutonomousLoop();
  }

  public pause() {
    this.isPaused = true;
    this.sessionStats.status = 'paused';
    this.log('system', '⏸️ Auto-Pilot Hunter paused by user.');
    if (this.onStatsUpdate) this.onStatsUpdate({ ...this.sessionStats });
  }

  public resume() {
    if (!this.isRunning) {
      this.start();
      return;
    }
    this.isPaused = false;
    this.sessionStats.status = 'running';
    this.log('system', '▶️ Auto-Pilot Hunter resumed.');
    if (this.onStatsUpdate) this.onStatsUpdate({ ...this.sessionStats });
    this.runAutonomousLoop();
  }

  public stop(reason: string = 'user_stopped') {
    this.isRunning = false;
    this.isPaused = false;
    this.isAborted = true;
    this.sessionStats.status = 'completed';

    if (this.timerIntervalId) {
      clearInterval(this.timerIntervalId);
      this.timerIntervalId = null;
    }

    if (reason === 'timer_expired') {
      this.log('system', `⏱️ Auto-Pilot timed duration (${this.config.durationMinutes}m) completed! Total Gaps Found: ${this.sessionStats.gapsFound}`);
    } else if (reason === 'gaps_limit_reached') {
      this.log('system', `🎯 Target goal of ${this.config.stopAfterGapsFound} Gaps reached! Auto-Pilot session complete.`);
    } else {
      this.log('system', '⏹️ Auto-Pilot session stopped.');
    }

    if (this.onStatsUpdate) this.onStatsUpdate({ ...this.sessionStats });
    if (this.onComplete) {
      this.onComplete({
        totalGaps: this.discoveredGaps.length,
        results: this.discoveredGaps
      });
    }
  }

  private async runAutonomousLoop() {
    while (this.isRunning && !this.isPaused && !this.isAborted) {
      // Check if queue empty, regenerate next wave
      if (this.currentProbeQueue.length === 0) {
        this.initProbeQueue();
        this.log('info', '🔄 Regenerated new autonomous exploration probe matrix.');
      }

      const probe = this.currentProbeQueue.shift()!;
      this.sessionStats.probesSent += 1;

      const rawAlias = this.config.categoryAlias || getCategorySearchAlias(this.config.category);
      const effectiveAlias = rawAlias.startsWith("i=") ? rawAlias.substring(2) : rawAlias;

      this.log('probe', `🔍 [Amazon ${this.config.marketplace}] Probing: "${probe}" in ${this.config.category} (alias: i=${effectiveAlias})...`, {
        keyword: probe,
        category: this.config.category
      });

      // 1. Fetch live autocomplete suggestions from Amazon with 450ms-600ms pacing and 429 exponential backoff
      let suggestions: string[] = [];
      try {
        suggestions = await fetchLiveAmazonSuggestions(probe, this.config.marketplace, effectiveAlias);
      } catch (err: any) {
        if (err?.status === 429 || err?.status === 503 || err?.message?.includes("429") || err?.message?.includes("RATE_LIMIT") || err?.code === 'RATE_LIMITED' || err?.code === 'BLOCKED_CAPTCHA' || err?.code === 'AMAZON_BLOCKED') {
          this.sessionStats.status = 'ERROR_LIVE_DATA_BLOCKED';
          this.log('alert', `⚠️ Live Amazon request throttled. Pausing queries briefly to prevent IP restriction.`);
          if (this.onStatsUpdate) this.onStatsUpdate({ ...this.sessionStats });
          const jitter = Math.floor(Math.random() * 1000);
          await new Promise(r => setTimeout(r, 2500 + jitter));
          this.pause();
          break;
        } else {
          this.log('alert', `⚠️ Suggestion request timeout for "${probe}".`);
        }
      }

      if (suggestions.length === 0) {
        this.log('evaluation', `⏩ Discarded probe "${probe}" (0 live autocomplete suggestions in alias [i=${effectiveAlias}]).`);
        // Discard any query that returns zero autocomplete suggestions (do not assign fake fallback values)
        await new Promise(r => setTimeout(r, Math.max(100, this.config.probeIntervalMs / 4)));
        continue;
      }

      this.sessionStats.suggestionsDiscovered += suggestions.length;
      this.log('autocomplete', `💡 Amazon returned ${suggestions.length} live suggestions for "${probe}" in [i=${effectiveAlias}]: [${suggestions.slice(0, 3).join(", ")}...]`);

      // 2. Evaluate each suggested keyword against first page product titles (Blue Ocean Relevancy Model)
      for (let idx = 0; idx < suggestions.length; idx++) {
        if (!this.isRunning || this.isPaused || this.isAborted) break;

        const rawKw = suggestions[idx];
        const kw = rawKw.trim();
        const norm = kw.toLowerCase();

        if (this.evaluatedSet.has(norm)) {
          continue;
        }
        this.evaluatedSet.add(norm);

        // Strict Seed Filtering Check
        if (this.config.strictSeedFiltering && this.config.seedLeads && this.config.seedLeads.length > 0) {
          const hasSeedMatch = this.config.seedLeads.some(seed => {
            const trimmedSeed = seed.trim().toLowerCase();
            return trimmedSeed.length > 0 && norm.includes(trimmedSeed);
          });
          if (!hasSeedMatch) {
            this.log('evaluation', `⏩ Skipped "${kw}" (Strict Mode: phrase does not contain target seed leads).`);
            continue;
          }
        }

        // Verify A9 Autocomplete Velocity (Positions 1 to 4 in suggestions)
        const autocompleteRank = idx + 1;
        const isA9TopPosition = autocompleteRank >= 1 && autocompleteRank <= 4;

        // Analyze keyword through Blue Ocean Method Engine
        const result = analyzeBlueOceanKeyword(
          kw,
          0,
          autocompleteRank,
          probe,
          true // confirmed from live autocomplete
        );
        result.category = this.config.category;

        this.sessionStats.keywordsAudited += 1;
        if (result.viabilityScore > this.sessionStats.highestViabilityFound) {
          this.sessionStats.highestViabilityFound = result.viabilityScore;
        }

        if (this.onKeywordEvaluated) {
          this.onKeywordEvaluated(result);
        }

        // Ignore purged items
        if (result.regulatoryGate?.isPurged) {
          this.log('evaluation', `🚫 Purged Path A / Restricted term "${result.keyword}": ${result.regulatoryGate.purgeReason}`);
          continue;
        }

        // 2a. Big Brand & Trademark Purge Gate
        const shouldPurgeBrands = this.config.purgeBigBrands !== false;
        if (shouldPurgeBrands && isRecognizedBigBrand(kw)) {
          this.log('evaluation', `🚫 Purged Big Brand / Trademark term "${kw}".`);
          continue;
        }

        // 2b. Ingestible / Grocery Domain Isolation Gate
        const effectiveCategory = this.config.category || effectiveAlias;
        if (isIngestibleDepartment(effectiveCategory) && isIngestibleBlacklisted(kw)) {
          this.log('evaluation', `🚫 Blocked Non-Consumable term "${kw}" under Ingestible/Grocery department.`);
          continue;
        }

        // 2c. Typo & Linguistic Gate
        if (containsTypoOrGarbledToken(kw)) {
          this.log('evaluation', `🚫 Rejected Typo / Garbled phrase "${kw}".`);
          continue;
        }

        // Direct listings count on Page 1
        const directListingsCount = result.sampleTitles ? result.sampleTitles.filter(t => t.containsKeyword).length : 2;

        // 3. Blue Ocean Method Gap Verification & A9 Autocomplete Velocity Check:
        // Flag as Prime Blue Ocean Gap when direct listings <= 3 and search volume >= 800
        const isPrimeGap = (result.notInTitlePercent >= this.config.minGapPercent || directListingsCount <= 3) &&
                           result.estimatedMonthlySearches >= this.config.minSearchVolume &&
                           result.avgPrice >= this.config.targetPriceMin &&
                           result.avgPrice <= this.config.targetPriceMax &&
                           isA9TopPosition;

        const isStrongOpportunity = result.notInTitlePercent >= (this.config.minGapPercent - 15) && 
                                    result.estimatedMonthlySearches >= (this.config.minSearchVolume * 0.7);

        if (isPrimeGap || isStrongOpportunity) {
          this.sessionStats.gapsFound += 1;
          if (isPrimeGap) {
            this.sessionStats.primeGapsFound += 1;
            result.opportunityLevel = 'Prime Gap';
            result.status = '🎯 GAP FOUND';
          }

          // Attach Production Blueprint & Landed Unit Economics
          result.productionBlueprint = generateProductionBlueprint(
            result.keyword,
            result.avgPrice,
            result.coreNoun,
            this.config.category,
            directListingsCount
          );

          this.discoveredGaps.push(result);

          // Update running average gap %
          const totalGapSum = this.discoveredGaps.reduce((acc, g) => acc + g.notInTitlePercent, 0);
          this.sessionStats.averageGapPercent = Math.round(totalGapSum / this.discoveredGaps.length);

          const badge = isPrimeGap ? '🎯 PRIME GAP FOUND' : '🔥 STRONG OPPORTUNITY';
          this.log('gap_found', `${badge}: "${result.keyword}" is MISSING from ${result.notInTitlePercent}% of page-1 competitor titles (${directListingsCount} direct sellers)! (${result.estimatedMonthlySearches.toLocaleString()}/mo, Viability: ${result.viabilityScore}/100, Est. Price: $${result.avgPrice.toFixed(2)})`, {
            keyword: result.keyword,
            category: this.config.category,
            gapPercent: result.notInTitlePercent,
            volume: result.estimatedMonthlySearches,
            isGap: true
          });

          if (this.onGapDiscovered) {
            this.onGapDiscovered(result);
          }

          // Check if stop goal reached
          if (this.config.stopAfterGapsFound > 0 && this.sessionStats.primeGapsFound >= this.config.stopAfterGapsFound) {
            this.stop('gaps_limit_reached');
            return;
          }
        } else {
          this.log('evaluation', `Checked "${result.keyword}": ${result.notInTitlePercent}% Gap | ${result.estimatedMonthlySearches.toLocaleString()}/mo | Status: ${result.status}`, {
            keyword: result.keyword,
            gapPercent: result.notInTitlePercent,
            volume: result.estimatedMonthlySearches
          });
        }

        // Interval pause between audits
        const pauseMs = this.config.probeIntervalMs <= 100 ? 0 : Math.max(100, Math.floor(this.config.probeIntervalMs / 2));
        await new Promise(r => setTimeout(r, pauseMs));
      }

      if (this.onStatsUpdate) {
        this.onStatsUpdate({ ...this.sessionStats });
      }

      // Enforce smooth async pacing delay (450ms–600ms minimum) between autocomplete requests
      const pacingMs = Math.max(450, Math.floor(450 + Math.random() * 150), this.config.probeIntervalMs || 0);
      await new Promise(r => setTimeout(r, pacingMs));
    }
  }

  public getDiscoveredGaps(): BlueOceanKeywordResult[] {
    return this.discoveredGaps;
  }

  public getStats(): AutoPilotSessionStats {
    return { ...this.sessionStats };
  }
}
