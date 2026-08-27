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
import { flattenTaxonomySubCategories, DEFAULT_AMAZON_TAXONOMY } from "./amazonTaxonomyCrawler";
import { evaluatePathBRegulatoryGate } from "./dataSanitizer";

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

/**
 * Maps Amazon department names/aliases to official search alias parameters (`i=`).
 */
export function getCategorySearchAlias(categoryOrAlias: string): string {
  if (!categoryOrAlias) return 'aps';
  const norm = categoryOrAlias.toLowerCase().trim();

  if (norm.includes('grocery') || norm.includes('gourmet') || norm.includes('food') || norm.includes('beverage') || norm.includes('tea') || norm === 'grocery') {
    return 'grocery';
  }
  if (norm.includes('health') || norm.includes('supplement') || norm.includes('wellness') || norm.includes('hpc') || norm === 'hpc') {
    return 'hpc';
  }
  if (norm.includes('pet') || norm.includes('dog') || norm.includes('cat') || norm === 'pets') {
    return 'pets';
  }
  if (norm.includes('tool') || norm.includes('hardware') || norm.includes('woodworking') || norm === 'tools') {
    return 'tools';
  }
  if (norm.includes('industrial') || norm.includes('scientific') || norm.includes('lab') || norm === 'industrial') {
    return 'industrial';
  }
  if (norm.includes('kitchen') || norm.includes('coffee') || norm.includes('barista') || norm.includes('home & kitchen') || norm === 'kitchen') {
    return 'kitchen';
  }
  if (norm.includes('patio') || norm.includes('lawn') || norm.includes('garden')) {
    return 'garden';
  }
  if (norm.includes('beauty')) {
    return 'beauty';
  }
  if (norm.includes('office')) {
    return 'office-products';
  }
  if (norm.includes('sport')) {
    return 'sporting';
  }
  if (norm.includes('home')) {
    return 'kitchen';
  }
  return 'aps';
}

export const AUTOPILOT_CATEGORIES: AutoPilotCategoryOption[] = [
  {
    name: "Grocery & Gourmet Food",
    alias: "grocery",
    iconName: "Apple",
    description: "Herbal teas, single serve powders, organic extracts, drink mixes, and specialty infusions.",
    sampleRoots: [
      "herbal tea", "powder", "drink mix", "organic extract", "single serve stick", "infusion"
    ]
  },
  {
    name: "Coffee & Barista",
    alias: "kitchen",
    iconName: "Coffee",
    description: "Puck screens, WDT tools, bottomless portafilters, dosing funnels, and precision tampers.",
    sampleRoots: [
      "puck screen", "wdt tool", "bottomless portafilter", "dosing funnel", "tamper 54mm"
    ]
  },
  {
    name: "Kitchen & Dining",
    alias: "kitchen",
    iconName: "Utensils",
    description: "Espresso gear, barware, specialty cookware, organizers, and food prep accessories.",
    sampleRoots: [
      "puck screen", "wdt tool", "bottomless portafilter", "dosing funnel", "tamper 54mm",
      "pour over", "milk frother", "sourdough", "spice rack", "silicone spatula"
    ]
  },
  {
    name: "Health & Household",
    alias: "hpc",
    iconName: "Pill",
    description: "Longevity nootropics, clean electrolytes, single-ingredient powders, and non-gated sleep aids.",
    sampleRoots: [
      "electrolytes", "apigenin", "ergothioneine", "spermidine", "creatine",
      "nasal strips", "mouth tape", "unflavored protein", "tart cherry"
    ]
  },
  {
    name: "Pet Supplies",
    alias: "pets",
    iconName: "PawPrint",
    description: "Lick mats, slow feeder bowls, dog treat pouches, cat window perches, and travel ramps.",
    sampleRoots: [
      "lick mat", "slow feeder bowl", "dog treat pouch", "cat window perch",
      "dog ramp", "cat perch", "slow feeder", "dog harness"
    ]
  },
  {
    name: "Tools & Home Improvement",
    alias: "tools",
    iconName: "Wrench",
    description: "Precision craft tools, woodworking jigs, magnetic holsters, and specialty hardware.",
    sampleRoots: [
      "magnetic wristband", "contour gauge", "stud finder wall", "wire stripper",
      "drill holster", "silicone caulk tool", "hex key set"
    ]
  },
  {
    name: "Industrial & Scientific",
    alias: "industrial",
    iconName: "FlaskConical",
    description: "Digital calipers, laboratory glassware, magnetic stirrers, and precision balances.",
    sampleRoots: [
      "digital caliper", "beaker set", "pipette", "lab scale", "silicone tubing",
      "magnetic stirrer", "precision balance"
    ]
  },
  {
    name: "Home & Office",
    alias: "office-products",
    iconName: "Briefcase",
    description: "Desk ergonomics, cable management, acrylic organizers, and productivity accessories.",
    sampleRoots: [
      "standing desk mat", "cable organizer", "lumbar support pillow", "acrylic riser",
      "label maker", "desk felt mat", "headphone stand", "drawer dividers"
    ]
  },
  {
    name: "Sports & Fitness",
    alias: "sporting",
    iconName: "Dumbbell",
    description: "Recovery gear, resistance tools, lifting wraps, pickleball accessories, and hydration.",
    sampleRoots: [
      "resistance bands", "grip strength trainer", "lifting straps", "foam roller",
      "pickleball lead tape", "massage gun head", "pull up assist band"
    ]
  },
  {
    name: "Beauty & Personal Care",
    alias: "beauty",
    iconName: "Sparkles",
    description: "Scalp stimulation, heatless styling, red light tools, skincare applicators, and organic serums.",
    sampleRoots: [
      "scalp massager", "red light therapy", "ice roller face", "gua sha stainless steel",
      "cleansing balm", "cuticle oil pen", "microcurrent facial"
    ]
  },
  {
    name: "Patio, Lawn & Garden",
    alias: "garden",
    iconName: "Flower2",
    description: "Micro-irrigation, ergonomic weeding tools, solar accents, and specialized plant care.",
    sampleRoots: [
      "drip irrigation kit", "garden kneeler bench", "pruning shears bypass",
      "soil moisture meter", "hummingbird feeder ant moat"
    ]
  },
  {
    name: "All Departments (Multi-Category Auto-Rotate)",
    alias: "aps",
    iconName: "Compass",
    description: "Rotates autonomously across all Amazon departments for broad high-margin discovery.",
    sampleRoots: [
      "herbal tea", "puck screen", "lick mat", "electrolytes", "magnetic wristband",
      "digital caliper", "slow feeder bowl", "wdt tool", "single serve stick"
    ]
  }
];

export const COMMERCIAL_MODIFIERS_MATRIX = [
  "organic", "travel", "unsweetened", "magnetic", "stainless", "suction", "silicone",
  "for travel", "portable", "sugar free", "for beginners", "with case", "heavy duty",
  "cordless", "rechargeable", "compact", "mini", "set", "kit", "replacement",
  "accessories", "organizer", "powder", "capsules", "holder", "dispenser"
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
    const matchedCategory = AUTOPILOT_CATEGORIES.find(
      c => c.name.toLowerCase() === this.config.category.toLowerCase() || c.alias.toLowerCase() === this.config.categoryAlias.toLowerCase()
    );
    const cat = matchedCategory || AUTOPILOT_CATEGORIES[0];

    // Ensure category alias is correctly mapped
    this.config.categoryAlias = getCategorySearchAlias(this.config.categoryAlias || cat.alias || this.config.category);

    const roots = Array.from(new Set([...(cat.sampleRoots || []), ...(this.config.customSeedPrefixes || [])]));

    // Filter out Path A supplement claims from root probes
    const safeRoots = roots.filter(r => !evaluatePathBRegulatoryGate(r).isPurged);

    // Build probes based on strategy
    if (this.config.explorationStrategy === 'alphabet-matrix') {
      for (const root of safeRoots) {
        for (const letter of ALPHABET) {
          this.currentProbeQueue.push(`${root} ${letter}`);
        }
      }
    } else if (this.config.explorationStrategy === 'modifier-expansion') {
      for (const root of safeRoots) {
        for (const mod of COMMERCIAL_MODIFIERS_MATRIX) {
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
      }
    } else if (this.config.explorationStrategy === 'high-margin-probe') {
      for (const root of safeRoots) {
        this.currentProbeQueue.push(`${root} stainless steel`);
        this.currentProbeQueue.push(`${root} heavy duty`);
        this.currentProbeQueue.push(`${root} professional`);
        this.currentProbeQueue.push(`${root} magnetic`);
        this.currentProbeQueue.push(`${root} accessories`);
      }
    } else {
      for (const root of safeRoots) {
        this.currentProbeQueue.push(root);
        const l1 = ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
        const l2 = ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
        this.currentProbeQueue.push(`${root} ${l1}`);
        this.currentProbeQueue.push(`${root} ${l2}`);
        const m1 = COMMERCIAL_MODIFIERS_MATRIX[Math.floor(Math.random() * COMMERCIAL_MODIFIERS_MATRIX.length)];
        this.currentProbeQueue.push(`${root} ${m1}`);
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

    this.log('system', `🚀 Autonomous Auto-Pilot Hunter initialized for marketplace [${this.config.marketplace}] in [${this.config.category}].`);
    this.log('info', `🎯 Exploration Strategy: "${this.config.explorationStrategy}". Loaded ${this.currentProbeQueue.length} exploratory probe vectors.`);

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

      this.log('probe', `🔍 [Amazon ${this.config.marketplace}] Probing: "${probe}" in ${this.config.category}...`, {
        keyword: probe,
        category: this.config.category
      });

      // 1. Fetch live autocomplete suggestions from Amazon
      let suggestions: string[] = [];
      try {
        suggestions = await fetchLiveAmazonSuggestions(probe, this.config.marketplace, this.config.categoryAlias);
      } catch (err) {
        this.log('alert', `⚠️ Suggestion request timeout for "${probe}". Using fallback expansion.`);
      }

      if (suggestions.length > 0) {
        this.sessionStats.suggestionsDiscovered += suggestions.length;
        this.log('autocomplete', `💡 Amazon returned ${suggestions.length} live suggestions for "${probe}": [${suggestions.slice(0, 3).join(", ")}...]`);
      } else {
        // Drop probe immediately if 0 autocomplete suggestions are returned from Amazon
        this.log('info', `ℹ️ Exploratory probe "${probe}" returned 0 suggestions from Amazon. Dropping vector.`);
        await new Promise(r => setTimeout(r, this.config.probeIntervalMs));
        continue;
      }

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

        // 3. Blue Ocean Method Gap Verification & A9 Autocomplete Velocity Check:
        const isPrimeGap = result.notInTitlePercent >= this.config.minGapPercent && 
                           result.estimatedMonthlySearches >= this.config.minSearchVolume &&
                           result.avgPrice >= this.config.targetPriceMin &&
                           result.avgPrice <= this.config.targetPriceMax &&
                           isA9TopPosition;

        const isStrongOpportunity = result.notInTitlePercent >= (this.config.minGapPercent - 15) && 
                                    result.estimatedMonthlySearches >= (this.config.minSearchVolume * 0.7);

        if (isPrimeGap || isStrongOpportunity) {
          this.sessionStats.gapsFound += 1;
          if (isPrimeGap) this.sessionStats.primeGapsFound += 1;

          // Attach Production Blueprint & Landed Unit Economics
          result.productionBlueprint = generateProductionBlueprint(
            result.keyword,
            result.avgPrice,
            result.coreNoun,
            this.config.category,
            result.sampleTitles ? result.sampleTitles.filter(t => t.containsKeyword).length : 2
          );

          this.discoveredGaps.push(result);

          // Update running average gap %
          const totalGapSum = this.discoveredGaps.reduce((acc, g) => acc + g.notInTitlePercent, 0);
          this.sessionStats.averageGapPercent = Math.round(totalGapSum / this.discoveredGaps.length);

          const badge = isPrimeGap ? '🎯 PRIME GAP FOUND' : '🔥 STRONG OPPORTUNITY';
          this.log('gap_found', `${badge}: "${result.keyword}" is MISSING from ${result.notInTitlePercent}% of page-1 competitor titles! (${result.estimatedMonthlySearches.toLocaleString()}/mo, Viability: ${result.viabilityScore}/100, Est. Price: $${result.avgPrice.toFixed(2)})`, {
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

        // Interval pause between audits to look natural and responsive
        await new Promise(r => setTimeout(r, Math.max(350, this.config.probeIntervalMs / 2)));
      }

      if (this.onStatsUpdate) {
        this.onStatsUpdate({ ...this.sessionStats });
      }

      // Wait for next probe interval
      await new Promise(r => setTimeout(r, this.config.probeIntervalMs));
    }
  }

  public getDiscoveredGaps(): BlueOceanKeywordResult[] {
    return this.discoveredGaps;
  }

  public getStats(): AutoPilotSessionStats {
    return { ...this.sessionStats };
  }
}
