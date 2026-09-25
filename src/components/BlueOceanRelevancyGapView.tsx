import React, { useState, useMemo, useCallback } from "react";
import { calculateViabilityScorecard, WEIGHTING_PROFILES, ScoringProfileName, ViabilityScorecardResult, ScorecardDimensionScore } from "../services/viabilityScorecardEngine";
import { 
  Search, 
  Sparkles, 
  Play, 
  RotateCcw, 
  Download, 
  ShieldCheck, 
  Layers, 
  Clock, 
  Sliders, 
  CheckCircle2, 
  XCircle, 
  ChevronRight, 
  HelpCircle, 
  Filter, 
  Eye, 
  Bookmark, 
  TrendingUp, 
  DollarSign, 
  FileSpreadsheet,
  AlertCircle,
  ShieldAlert,
  ExternalLink,
  Tag,
  Zap,
  Bot,
  BarChart3,
  Wrench,
  Package,
  Upload,
  Cpu
} from "lucide-react";
import { BlueOceanKeywordResult, BlueOceanEngineConfig, SampleProductTitle } from "../types";
import { 
  runBFSRelevancyDiscovery, 
  generateSanitizedCSV, 
  analyzeBlueOceanKeyword,
  classifyTitleMatchTier,
  stemWord
} from "../services/blueOceanMethodEngine";
import { sanitizeDisplayText, formatCurrency, formatNumber, isInvalidOrGibberish } from "../utils/sanitizeText";
import { DataModeBanner } from "./DataModeBanner";
import { SecureAnalysisProgressPanel } from "./common/SecureAnalysisProgressPanel";

interface BlueOceanRelevancyGapViewProps {
  onOpenCalculatorWithPrice?: (keyword: string, price: number) => void;
  onBookmarkKeyword?: (keywordResult: BlueOceanKeywordResult) => void;
  onSwitchToAutoPilot?: () => void;
  onInspectXRay?: (keyword: string, category: string) => void;
  onOpenListingOptimizer?: (params: { keyword?: string; price?: number; productTitle?: string; coreKeyword?: string; category?: string; gapKeywords?: string[]; competitorWeaknesses?: string[]; materials?: string[] }) => void;
  onOpenReviewMiner?: (params: { targetProductOrAsin?: string; keyword?: string; category?: string }) => void;
  onOpenAlibabaRfq?: (params: { keyword?: string; price?: number; productTitle?: string; category?: string; targetFobPrice?: number; retailPrice?: number; materials?: string[] }) => void;
  onOpenCsvImporter?: () => void;
  externalImportedResults?: BlueOceanKeywordResult[];
}

const PRESET_SEED_PACKS = [
  {
    name: "Longevity & Health (Blue Ocean Method Samples)",
    seeds: "carnivore electrolytes\nberberine tea\norganic turmeric\napigenin powder\nergothioneine powder\nspermidine powder\nDHM powder\ncalcium alpha-ketoglutarate"
  },
  {
    name: "Specialty Kitchen & Coffee",
    seeds: "espresso puck screen stand\ntravel pour over coffee kit\nsourdough starter warmer\ncast iron scrubber with handle\nmagnetic knife bar walnut"
  },
  {
    name: "Pet & Ergonomic Home",
    seeds: "anti slip dog couch ramp\nergonomic crochet hooks with case\ncat window perch heavy duty\nslow feeder dog bowl stainless steel"
  }
];

export const BlueOceanRelevancyGapView: React.FC<BlueOceanRelevancyGapViewProps> = ({
  onOpenCalculatorWithPrice,
  onBookmarkKeyword,
  onSwitchToAutoPilot,
  onInspectXRay,
  onOpenListingOptimizer,
  onOpenReviewMiner,
  onOpenAlibabaRfq,
  onOpenCsvImporter,
  externalImportedResults
}) => {
  // Input State
  const [seedInput, setSeedInput] = useState<string>(
    "carnivore electrolytes\nberberine tea\norganic turmeric\napigenin powder"
  );
  
  // Configuration State (Section 39)
  const [config, setConfig] = useState<BlueOceanEngineConfig>({
    maxDepth: 1, // 0: Seed only, 1: Autocomplete depth 1, 2: Recursive depth 2
    timerLimitSeconds: 30, // 0 for uncapped
    maxKeywords: 25,
    minGapThreshold: 70, // Prime gap threshold
    targetPriceMin: 15,
    targetPriceMax: 85,
    useProxy: false,
    marketplace: "US"
  });

  // Execution State
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [liveDataUnavailable, setLiveDataUnavailable] = useState<boolean>(false);
  const [currentProgress, setCurrentProgress] = useState<{
    processedCount: number;
    currentKeyword: string;
    queueLength: number;
  }>({
    processedCount: 0,
    currentKeyword: "",
    queueLength: 0
  });

  // Results State
  const [results, setResults] = useState<BlueOceanKeywordResult[]>(() => {
    return [
      analyzeBlueOceanKeyword("carnivore electrolytes", 0, 1, undefined, true),
      analyzeBlueOceanKeyword("berberine tea", 0, 1, undefined, true),
      analyzeBlueOceanKeyword("organic turmeric", 0, 1, undefined, true),
      analyzeBlueOceanKeyword("apigenin powder", 0, 1, undefined, true)
    ];
  });

  // Merge external imported CSV keywords when received
  React.useEffect(() => {
    if (externalImportedResults && externalImportedResults.length > 0) {
      setResults(prev => {
        const existingKeys = new Set(prev.map(p => p.keyword.toLowerCase()));
        const newUnique = externalImportedResults.filter(e => !existingKeys.has(e.keyword.toLowerCase()));
        return [...newUnique, ...prev];
      });
    }
  }, [externalImportedResults]);

  // Table Filters & Sorting
  const [filterOpportunity, setFilterOpportunity] = useState<string>("all");
  const [filterEvergreen, setFilterEvergreen] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [sortBy, setSortBy] = useState<'viability' | 'gap' | 'searches' | 'price'>('viability');

  // Selected Detail Modal
  const [selectedResult, setSelectedResult] = useState<BlueOceanKeywordResult | null>(null);
  const [showPrivacyModal, setShowPrivacyModal] = useState<boolean>(false);
  const [showExtensionModal, setShowExtensionModal] = useState<boolean>(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState<boolean>(false);
  const [remainingCredits, setRemainingCredits] = useState<number>(14);
  const [maxCredits, setMaxCredits] = useState<number>(15);
  const [isPro, setIsPro] = useState<boolean>(false);
  const [activeProfile, setActiveProfile] = useState<ScoringProfileName>('default');
  const [savedKeywordIds, setSavedKeywordIds] = useState<Set<string>>(new Set());

  // Handshake with Chrome Extension on mount
  React.useEffect(() => {
    const mockToken = "sb_mock_jwt_token_user_12345";
    if ((window as any).chrome?.runtime?.sendMessage) {
      try {
        (window as any).chrome.runtime.sendMessage(
          "YOUR_CHROME_EXTENSION_ID_HERE",
          { action: "SET_AUTH_TOKEN", token: mockToken },
          (response: any) => {
            console.log("Extension token handshake response:", response);
          }
        );
      } catch (e) {
        console.log("Extension not detected or handshake skipped in preview.");
      }
    }
  }, []);

  // Handle BFS Live Discovery Run
  const handleStartDiscovery = useCallback(async () => {
    if (remainingCredits <= 0 && !isPro) {
      setShowUpgradeModal(true);
      return;
    }

    const seeds = seedInput
      .split("\n")
      .map(s => s.trim())
      .filter(s => s.length > 0);

    if (seeds.length === 0) return;

    setIsRunning(true);
    setLiveDataUnavailable(false);
    setRemainingCredits(prev => Math.max(0, prev - 1));
    setCurrentProgress({
      processedCount: 0,
      currentKeyword: seeds[0],
      queueLength: seeds.length
    });

    try {
      const discovered = await runBFSRelevancyDiscovery(
        seeds,
        config,
        (update) => {
          setCurrentProgress({
            processedCount: update.processedCount,
            currentKeyword: update.currentKeyword,
            queueLength: update.queueLength
          });
          setResults(update.results);
        }
      );
      if (!discovered || discovered.length === 0) {
        setResults([]);
        setLiveDataUnavailable(true);
      } else {
        setResults(discovered);
      }
    } catch (err) {
      console.error("Discovery error:", err);
      setResults([]);
      setLiveDataUnavailable(true);
    } finally {
      setIsRunning(false);
    }
  }, [remainingCredits, isPro, seedInput, config]);

  // Filtered & Sorted Results
  const filteredResults = useMemo(() => {
    return results.filter(r => {
      if (searchTerm) {
        const q = searchTerm.toLowerCase();
        if (!r.keyword.toLowerCase().includes(q) && !r.details.toLowerCase().includes(q)) {
          return false;
        }
      }
      if (filterOpportunity !== "all") {
        if (filterOpportunity === "prime" && r.opportunityLevel !== "Prime Gap") return false;
        if (filterOpportunity === "strong" && r.opportunityLevel !== "Strong Opportunity" && r.opportunityLevel !== "Prime Gap") return false;
        if (filterOpportunity === "saturated" && r.opportunityLevel !== "Low / Saturated") return false;
      }
      if (filterEvergreen !== "all") {
        if (filterEvergreen === "evergreen" && !r.isEvergreen) return false;
        if (filterEvergreen === "seasonal" && r.isEvergreen) return false;
      }
      return true;
    }).sort((a, b) => {
      if (sortBy === 'viability') return b.viabilityScore - a.viabilityScore;
      if (sortBy === 'gap') return b.notInTitlePercent - a.notInTitlePercent;
      if (sortBy === 'searches') return b.estimatedMonthlySearches - a.estimatedMonthlySearches;
      if (sortBy === 'price') return b.avgPrice - a.avgPrice;
      return 0;
    });
  }, [results, searchTerm, filterOpportunity, filterEvergreen, sortBy]);

  // KPIs
  const primeGapsCount = results.filter(r => r.notInTitlePercent >= 70).length;
  const avgViability = results.length > 0 
    ? Math.round(results.reduce((acc, r) => acc + r.viabilityScore, 0) / results.length) 
    : 0;
  const avgGapPercent = results.length > 0 
    ? Math.round(results.reduce((acc, r) => acc + r.notInTitlePercent, 0) / results.length) 
    : 0;

  // Handle Export (Section 41, 73, 95)
  const handleExportSanitizedCSV = useCallback(() => {
    const csvContent = generateSanitizedCSV(filteredResults);
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const hh = String(now.getHours()).padStart(2, '0');
    const min = String(now.getMinutes()).padStart(2, '0');
    const ss = String(now.getSeconds()).padStart(2, '0');
    const filename = `amazon_gap_analysis_${yyyy}${mm}${dd}_${hh}${min}${ss}.csv`;

    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [filteredResults]);

  const handleSaveKeyword = useCallback((res: BlueOceanKeywordResult) => {
    setSavedKeywordIds(prev => new Set([...prev, res.id]));
    if (onBookmarkKeyword) {
      onBookmarkKeyword(res);
    }
  }, [onBookmarkKeyword]);

  return (
    <div className="space-y-6">

      {/* Transparent Data Provenance & Source Mode Banner */}
      <DataModeBanner
        classification="modeled-heuristic"
        sourceName="Amazon Gap Finder Blue Ocean Heuristic Engine v2.0"
        marketplace={config.marketplace}
        onImportClick={onOpenCsvImporter}
      />
      
      {/* Header Banner - Blue Ocean Method Relevancy Gap Finder */}
      <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
        <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
          <div className="space-y-3 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-black bg-amber-400 text-neutral-950 border-2 border-neutral-900 dark:border-slate-800 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
                Blue Ocean Method Specification
              </span>
              <span className="px-3 py-1 rounded-full text-xs font-black bg-emerald-100 text-emerald-950 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800 border-2 flex items-center gap-1 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                Local-First &amp; Zero Account Login
              </span>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-neutral-100 text-neutral-800 dark:bg-slate-800 dark:text-slate-200 border-2 border-neutral-900 dark:border-slate-700 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
                Primary Signal: Not in Title %
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-neutral-900 dark:text-white tracking-tight">
              Amazon Market Relevancy Gap Finder
            </h1>
            <p className="text-xs sm:text-sm text-neutral-700 dark:text-slate-300 font-medium leading-relaxed">
              Discovers underserved search demand by analyzing the ratio of first-page Amazon listings that fail to include the exact search keyword in their product titles (<strong>Relevancy Gap %</strong>).
            </p>
          </div>

          <div className="flex flex-wrap lg:flex-col items-stretch sm:items-end gap-2.5 shrink-0 w-full lg:w-auto">
            {onOpenCsvImporter && (
              <button
                id="import-csv-data-btn"
                onClick={onOpenCsvImporter}
                className="px-4 py-2.5 rounded-2xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-black uppercase tracking-tight border-2 border-neutral-900 dark:border-slate-700 flex items-center justify-center gap-2 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none active:translate-x-0.5 active:translate-y-0.5 transition-all w-full sm:w-auto"
              >
                <Upload className="w-4 h-4 text-amber-300" />
                <span>Import Helium 10 / ABA CSV</span>
              </button>
            )}
            {onSwitchToAutoPilot && (
              <button
                id="launch-autopilot-btn"
                onClick={onSwitchToAutoPilot}
                className="px-4 py-2.5 rounded-2xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white text-xs font-black uppercase tracking-tight border-2 border-neutral-900 dark:border-slate-700 flex items-center justify-center gap-2 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none active:translate-x-0.5 active:translate-y-0.5 transition-all w-full sm:w-auto"
              >
                <Bot className="w-4 h-4 text-amber-300 animate-bounce" />
                <span>Auto-Pilot Autonomous Hunter &rarr;</span>
              </button>
            )}
            <button
              onClick={() => setShowExtensionModal(true)}
              className="px-4 py-2.5 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black uppercase tracking-tight border-2 border-neutral-900 dark:border-slate-700 flex items-center justify-center gap-2 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none active:translate-x-0.5 active:translate-y-0.5 transition-all w-full sm:w-auto"
            >
              <Cpu className="w-4 h-4 text-amber-300" />
              <span>Chrome Extension (Manifest V3)</span>
            </button>
            <button
              onClick={() => setShowPrivacyModal(true)}
              className="px-4 py-2.5 rounded-2xl bg-neutral-100 hover:bg-neutral-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-neutral-900 dark:text-slate-100 text-xs font-black uppercase tracking-tight border-2 border-neutral-900 dark:border-slate-700 flex items-center justify-center gap-2 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none active:translate-x-0.5 active:translate-y-0.5 transition-all w-full sm:w-auto"
            >
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Privacy &amp; Security Checklist</span>
            </button>
            <button
              id="export-blue-ocean-csv-btn"
              onClick={handleExportSanitizedCSV}
              disabled={liveDataUnavailable || filteredResults.length === 0}
              className="px-4 py-2.5 rounded-2xl bg-neutral-900 dark:bg-slate-950 hover:bg-neutral-800 disabled:opacity-50 text-white text-xs font-black uppercase tracking-tight border-2 border-neutral-900 dark:border-slate-700 flex items-center justify-center gap-2 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none active:translate-x-0.5 active:translate-y-0.5 transition-all w-full sm:w-auto"
            >
              <Download className="w-4 h-4 text-amber-400" />
              <span>Export Sanitized CSV</span>
            </button>
          </div>
        </div>

        {/* Bento Stats Ribbon */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 mt-6 pt-6 border-t-2 border-neutral-200 dark:border-slate-800">
          <div className="bg-amber-100 dark:bg-amber-950/50 border-2 border-amber-300 dark:border-amber-800 rounded-2xl p-4 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
            <div className="text-[10px] font-black uppercase tracking-wider text-amber-950 dark:text-amber-300">Prime Gaps Found (≥70%)</div>
            <div className="text-2xl sm:text-3xl font-black text-neutral-950 dark:text-white mt-1">{primeGapsCount} / {results.length}</div>
            <div className="text-[11px] text-amber-900 dark:text-amber-400 font-bold mt-0.5">Underserved titles</div>
          </div>

          <div className="bg-emerald-100 dark:bg-emerald-950/50 border-2 border-emerald-300 dark:border-emerald-800 rounded-2xl p-4 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
            <div className="text-[10px] font-black uppercase tracking-wider text-emerald-950 dark:text-emerald-300">Average Relevancy Gap</div>
            <div className="text-2xl sm:text-3xl font-black text-emerald-950 dark:text-white mt-1">{avgGapPercent}%</div>
            <div className="text-[11px] text-emerald-800 dark:text-emerald-400 font-bold mt-0.5">Not in competitor titles</div>
          </div>

          <div className="bg-white dark:bg-slate-900 border-2 border-slate-200 dark:border-slate-800 rounded-2xl p-4 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
            <div className="text-[10px] font-black uppercase tracking-wider text-neutral-600 dark:text-slate-400">Average Viability Score</div>
            <div className="text-2xl sm:text-3xl font-black text-neutral-950 dark:text-white mt-1">{avgViability}/100</div>
            <div className="text-[11px] text-neutral-600 dark:text-slate-400 font-medium mt-0.5">Weighted 4-factor score</div>
          </div>

          <div className="bg-neutral-900 dark:bg-slate-950 text-white border-2 border-neutral-900 dark:border-slate-800 rounded-2xl p-4 shadow-[2px_2px_0px_0px_rgba(0,0,0,0.3)] dark:shadow-none">
            <div className="text-[10px] font-black uppercase tracking-wider text-neutral-400 dark:text-slate-400">BFS Search Depth</div>
            <div className="text-2xl sm:text-3xl font-black text-amber-400 mt-1">Depth {config.maxDepth}</div>
            <div className="text-[11px] text-neutral-300 dark:text-slate-300 font-semibold mt-0.5">Recursive Autocomplete</div>
          </div>
        </div>
      </div>

      {/* Control Console: Seed Input & Engine Parameters */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left: Seed Keyword Textarea & Presets (Section 5, 36) */}
        <div className="lg:col-span-7 bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="w-5 h-5 text-amber-500" />
              <h2 className="text-sm sm:text-base font-black uppercase tracking-tight text-neutral-900 dark:text-white">
                Seed Keywords (1 per line)
              </h2>
            </div>
            <span className="text-xs font-bold text-neutral-600 dark:text-slate-400">
              {seedInput.split("\n").filter(s => s.trim().length > 0).length} seeds entered
            </span>
          </div>

          <textarea
            id="seed-keywords-input"
            rows={5}
            value={seedInput}
            onChange={(e) => setSeedInput(e.target.value)}
            disabled={isRunning}
            placeholder="Enter seed keywords on separate lines:&#10;carnivore electrolytes&#10;berberine tea&#10;organic turmeric"
            className="w-full p-4 text-xs sm:text-sm bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-2xl text-neutral-900 dark:text-slate-100 font-mono font-bold focus:bg-white dark:focus:bg-slate-900 focus:ring-0 outline-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none resize-y"
          />

          {/* Seed Packs Quick Selector */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-black uppercase text-neutral-700 dark:text-slate-300 tracking-wider">
              Quick Seed Packs:
            </div>
            <div className="flex flex-wrap gap-2">
              {PRESET_SEED_PACKS.map((pack, idx) => (
                <button
                  key={idx}
                  onClick={() => setSeedInput(pack.seeds)}
                  disabled={isRunning}
                  className="px-3 py-1.5 rounded-xl bg-neutral-100 dark:bg-slate-800 hover:bg-amber-100 dark:hover:bg-amber-950/60 text-neutral-900 dark:text-slate-200 text-xs font-bold border-2 border-neutral-900 dark:border-slate-700 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] dark:shadow-none transition-all text-left"
                >
                  {pack.name}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right: Engine Parameters & Launch Action (Section 11, 14, 39) */}
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <Sliders className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <h2 className="text-sm sm:text-base font-black uppercase tracking-tight text-neutral-900 dark:text-white">
                BFS Research Configuration
              </h2>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              {/* Max Depth Selector (Section 11) */}
              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-neutral-700 dark:text-slate-300 mb-1">
                  Recursive Depth
                </label>
                <select
                  value={config.maxDepth}
                  onChange={(e) => setConfig({ ...config, maxDepth: Number(e.target.value) })}
                  disabled={isRunning}
                  className="w-full p-2 bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100 outline-none"
                >
                  <option value={0}>Depth 0 (Seeds Only)</option>
                  <option value={1}>Depth 1 (1-Level Autocomplete)</option>
                  <option value={2}>Depth 2 (Deep Recursive BFS)</option>
                </select>
              </div>

              {/* Research Timer Limit (Section 14) */}
              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-neutral-700 dark:text-slate-300 mb-1">
                  Session Limit
                </label>
                <select
                  value={config.timerLimitSeconds}
                  onChange={(e) => setConfig({ ...config, timerLimitSeconds: Number(e.target.value) })}
                  disabled={isRunning}
                  className="w-full p-2 bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100 outline-none"
                >
                  <option value={15}>15 Seconds Timer</option>
                  <option value={30}>30 Seconds Timer</option>
                  <option value={60}>60 Seconds Timer</option>
                  <option value={0}>Uncapped Timer</option>
                </select>
              </div>

              {/* Min Gap Threshold (Section 16, 17) */}
              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-neutral-700 dark:text-slate-300 mb-1">
                  Prime Gap Min %
                </label>
                <select
                  value={config.minGapThreshold}
                  onChange={(e) => setConfig({ ...config, minGapThreshold: Number(e.target.value) })}
                  disabled={isRunning}
                  className="w-full p-2 bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100 outline-none"
                >
                  <option value={50}>≥ 50% Not in Title</option>
                  <option value={65}>≥ 65% Not in Title</option>
                  <option value={70}>≥ 70% (Blue Ocean Standard)</option>
                  <option value={80}>≥ 80% (Extreme Gap)</option>
                </select>
              </div>

              {/* Target Price Target (Section 30) */}
              <div>
                <label className="block text-[10px] font-black uppercase tracking-wider text-neutral-700 dark:text-slate-300 mb-1">
                  Target Price Range
                </label>
                <div className="p-2 bg-neutral-100 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100 text-center">
                  $15 – $85 USD
                </div>
              </div>
            </div>
          </div>

          {/* Execution Button & Live Status */}
          <div className="space-y-2 pt-3 border-t-2 border-neutral-200 dark:border-slate-800">
            {isRunning && (
              <SecureAnalysisProgressPanel
                isAnalyzing={isRunning}
                isComplete={false}
                completedCount={currentProgress.processedCount}
                totalCount={currentProgress.processedCount + currentProgress.queueLength}
                stages={[
                  { id: "proxy", label: "Connecting to secure proxy infrastructure..." },
                  { id: "serp", label: "Retrieving live Amazon SERP & autocomplete..." },
                  { id: "titles", label: `Analyzing competitor title gaps for "${currentProgress.currentKeyword}"...` },
                  { id: "demand", label: "Calculating true demand & ABA Search Frequency Rank..." },
                  { id: "scorecard", label: "Building 7-dimension explainable scorecard..." }
                ]}
              />
            )}

            <div className="flex items-center gap-2">
              <button
                id="run-blue-ocean-discovery-btn"
                onClick={handleStartDiscovery}
                disabled={isRunning || !seedInput.trim()}
                className="flex-1 py-3.5 px-4 bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-neutral-950 font-black uppercase tracking-tight text-xs sm:text-sm rounded-2xl border-2 border-neutral-900 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] dark:shadow-none active:translate-x-0.5 active:translate-y-0.5 transition-all flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-neutral-950" />
                <span>{isRunning ? "Discovering Relevancy Gaps..." : "Run Blue Ocean Relevancy Discovery"}</span>
              </button>

              <button
                onClick={() => {
                  setResults([]);
                  setSeedInput("");
                }}
                disabled={isRunning}
                title="Clear results"
                className="p-3.5 rounded-2xl bg-neutral-100 dark:bg-slate-800 hover:bg-neutral-200 dark:hover:bg-slate-700 text-neutral-800 dark:text-slate-200 border-2 border-neutral-900 dark:border-slate-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

      </div>

      {/* Fail-Closed Live Data Error Alert Banner */}
      {liveDataUnavailable && (
        <div id="live-amazon-error-banner" className="p-4 bg-rose-100 dark:bg-rose-950/80 border-2 border-rose-600 dark:border-rose-800 rounded-2xl text-rose-950 dark:text-rose-100 font-bold text-sm shadow-md flex items-center gap-3">
          <AlertCircle className="w-6 h-6 text-rose-600 dark:text-rose-400 shrink-0" />
          <span>❌ Real-time Amazon data could not be fetched. Scraping was throttled or blocked by Amazon. No fake data was generated.</span>
        </div>
      )}

      {/* Primary Results Table (Section 34) */}
      <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-5">
        
        {/* Table Filter Strip */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b-2 border-neutral-200 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-lg font-black text-neutral-900 dark:text-white tracking-tight">
              Marketplace Analysis Results ({filteredResults.length})
            </h3>
            
            {/* Quick Search */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-neutral-500 dark:text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Filter keywords..."
                className="pl-8 pr-3 py-1.5 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100 outline-none w-48"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs">
            {/* Opportunity Filter */}
            <select
              value={filterOpportunity}
              onChange={(e) => setFilterOpportunity(e.target.value)}
              className="p-2 bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100 outline-none"
            >
              <option value="all">All Opportunities</option>
              <option value="prime">🎯 Prime Gaps Only (≥70%)</option>
              <option value="strong">🔥 Strong &amp; Prime Gaps</option>
              <option value="saturated">⚠️ Saturated Only</option>
            </select>

            {/* Evergreen Filter */}
            <select
              value={filterEvergreen}
              onChange={(e) => setFilterEvergreen(e.target.value)}
              className="p-2 bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100 outline-none"
            >
              <option value="all">Evergreen + Seasonal</option>
              <option value="evergreen">Evergreen Only 🌲</option>
              <option value="seasonal">Seasonal Only 🍂</option>
            </select>

            {/* Sort Filter */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="p-2 bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100 outline-none"
            >
              <option value="viability">Sort: Viability Score</option>
              <option value="gap">Sort: Relevancy Gap %</option>
              <option value="searches">Sort: Est. Search Volume</option>
              <option value="price">Sort: Average Price</option>
            </select>
          </div>
        </div>

        {/* 10-Column Result Table (Section 34) */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse min-w-[950px]">
            <thead>
              <tr className="border-b-2 border-neutral-900 dark:border-slate-800 text-[11px] font-black uppercase tracking-wider text-neutral-900 dark:text-slate-100 bg-neutral-100 dark:bg-slate-950">
                <th className="p-3.5">Keyword</th>
                <th className="p-3.5 text-center">Data Source</th>
                <th className="p-3.5 text-center">Viability</th>
                <th className="p-3.5 text-right">Est. Searches / SFR (H10 &amp; ABA)</th>
                <th className="p-3.5 text-center">Not in Title %</th>
                <th className="p-3.5 text-right">Avg Price</th>
                <th className="p-3.5">Price Category</th>
                <th className="p-3.5 text-center">Evergreen</th>
                <th className="p-3.5">Opportunity</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-center">Action / Details</th>
              </tr>
            </thead>
            <tbody className="divide-y-2 divide-neutral-100 dark:divide-slate-800">
              {filteredResults.length === 0 ? (
                <tr>
                  <td colSpan={11} className="p-8 text-center text-neutral-500 dark:text-slate-400 font-bold">
                    No keyword results match current filters. Click &quot;Run Blue Ocean Relevancy Discovery&quot; to begin.
                  </td>
                </tr>
              ) : (
                filteredResults.map((item) => {
                  const isPrime = item.notInTitlePercent >= 70;
                  const isSaved = savedKeywordIds.has(item.id);

                  return (
                    <tr 
                      key={item.id} 
                      className={`hover:bg-amber-50/60 dark:hover:bg-slate-800/60 transition-colors font-medium ${
                        isPrime ? "bg-amber-50/30 dark:bg-amber-950/20" : ""
                      }`}
                    >
                      {/* 1. Keyword */}
                      <td className="p-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-black text-neutral-900 dark:text-white text-sm">
                            {sanitizeDisplayText(item.keyword)}
                          </span>
                          {item.depth > 0 && (
                            <span className="px-1.5 py-0.5 rounded text-[9px] font-black bg-neutral-200 dark:bg-slate-800 text-neutral-800 dark:text-slate-300">
                              D{item.depth}
                            </span>
                          )}
                        </div>
                        {item.parentKeyword && (
                          <div className="text-[10px] text-neutral-500 dark:text-slate-400 font-semibold mt-0.5">
                            ↳ via &quot;{sanitizeDisplayText(item.parentKeyword)}&quot;
                          </div>
                        )}
                        {item.substituteSpillover && (
                          <div className="mt-1">
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-purple-100 text-purple-900 border border-purple-300 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800" title="Substitute sales (capsules/gummies) outnumber direct sales by >5x">
                              ⚡ Substitute Spillover (&gt;5x)
                            </span>
                          </div>
                        )}
                      </td>

                      {/* Data Source Badge */}
                      <td className="p-3.5 text-center shrink-0">
                        {item.isMockFallback ? (
                          <span className="inline-block px-2 py-1 rounded-xl text-[10px] font-black bg-amber-100 text-amber-950 border border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800 shadow-sm" title="Awaiting live probe. Click Run Blue Ocean Relevancy Discovery for live Amazon data.">
                            [MODELED ESTIMATE]
                          </span>
                        ) : item.isLiveSerpVerified || item.dataSourceBadge === '[LIVE SERP VERIFIED]' ? (
                          <span className="inline-block px-2 py-1 rounded-xl text-[10px] font-black bg-emerald-100 text-emerald-950 border border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800 shadow-sm" title="Search volume calculated from actual bought in past month units">
                            [LIVE SERP VERIFIED]
                          </span>
                        ) : (
                          <span className="inline-block px-2 py-1 rounded-xl text-[10px] font-black bg-blue-100 text-blue-900 border border-blue-300 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800 shadow-sm" title="Verified Amazon search suggestion with calibrated long-tail volume">
                            [AUTOCOMPLETE SUGGESTION]
                          </span>
                        )}
                      </td>

                      {/* 2. Viability Score (0-100) */}
                      <td className="p-3.5 text-center">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-xl text-xs font-black border-2 border-neutral-900 dark:border-slate-700 ${
                          item.viabilityScore >= 85 
                            ? "bg-amber-400 text-neutral-950" 
                            : item.viabilityScore >= 70 
                            ? "bg-emerald-200 dark:bg-emerald-900 text-emerald-950 dark:text-emerald-100"
                            : item.viabilityScore >= 50 
                            ? "bg-neutral-100 dark:bg-slate-800 text-neutral-900 dark:text-slate-200"
                            : "bg-rose-100 dark:bg-rose-950 text-rose-950 dark:text-rose-200"
                        }`}>
                          {item.viabilityScore}/100
                        </span>
                      </td>

                      {/* 3. Estimated Monthly Searches & Search Frequency Rank */}
                      <td className="p-3.5 text-right font-bold text-neutral-900 dark:text-white">
                        {item.estimatedMonthlySearches > 0 ? (
                          <div className="space-y-1">
                            <div className="text-sm font-black text-neutral-900 dark:text-white">
                              {formatNumber(item.estimatedMonthlySearches)}
                              <span className="text-[10px] font-semibold text-neutral-500 dark:text-slate-400">/mo</span>
                            </div>
                            <div className="flex items-center justify-end gap-1 flex-wrap">
                              {item.estimatedSearchFrequencyRank && item.estimatedSearchFrequencyRank < 3000000 && (
                                <span className="text-[9px] font-black px-1.5 py-0.5 rounded bg-purple-100 text-purple-900 border border-purple-200 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800" title="Amazon Brand Analytics Search Frequency Rank (Helium 10 standard)">
                                  SFR #{item.estimatedSearchFrequencyRank >= 1000 ? `${(item.estimatedSearchFrequencyRank / 1000).toFixed(1)}k` : item.estimatedSearchFrequencyRank}
                                </span>
                              )}
                              {item.searchVolumeEvidence && (
                                <span className={`text-[9px] font-black uppercase px-1.5 py-0.5 rounded ${
                                  item.searchVolumeEvidence.confidence.includes('High')
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300'
                                    : item.searchVolumeEvidence.confidence.includes('Medium')
                                    ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300'
                                    : item.searchVolumeEvidence.confidence.includes('Long-Tail')
                                    ? 'bg-neutral-100 text-neutral-700 dark:bg-slate-800 dark:text-slate-300'
                                    : 'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-300'
                                }`}>
                                  {item.searchVolumeEvidence.confidence}
                                </span>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-0.5">
                            <span className="text-xs font-black text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 px-2 py-0.5 rounded border border-rose-200 dark:border-rose-800 inline-block">
                              0 (Unindexed)
                            </span>
                            <div className="text-[9px] font-semibold text-neutral-400 dark:text-slate-500">
                              SFR &gt;3M / Gibberish
                            </div>
                          </div>
                        )}
                      </td>

                      {/* 4. Not in Title % (Primary Relevancy Gap) */}
                      <td className="p-3.5 text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <span className={`px-2.5 py-1 rounded-xl text-xs font-black border-2 border-neutral-900 dark:border-slate-700 ${
                            item.notInTitlePercent >= 70 
                              ? "bg-rose-400 text-neutral-950" 
                              : item.notInTitlePercent >= 45 
                              ? "bg-amber-200 text-amber-950" 
                              : "bg-neutral-100 dark:bg-slate-800 text-neutral-700 dark:text-slate-300"
                          }`}>
                            {item.notInTitlePercent}%
                          </span>
                        </div>
                      </td>

                      {/* 5. Average Price */}
                      <td className="p-3.5 text-right font-black text-neutral-900 dark:text-white">
                        {formatCurrency(item.avgPrice)}
                      </td>

                      {/* 6. Price Category */}
                      <td className="p-3.5">
                        <span className={`text-[11px] font-bold ${
                          item.priceCategory.includes("Ideal") 
                            ? "text-emerald-700 dark:text-emerald-400 font-black"
                            : item.priceCategory.includes("Suitable") 
                            ? "text-neutral-800 dark:text-slate-300"
                            : "text-rose-600 dark:text-rose-400"
                        }`}>
                          {item.priceCategory}
                        </span>
                      </td>

                      {/* 7. Evergreen Status */}
                      <td className="p-3.5 text-center">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${
                          item.isEvergreen 
                            ? "bg-emerald-100 text-emerald-950 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800"
                            : "bg-orange-100 text-orange-900 border-orange-300 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800"
                        }`}>
                          {item.isEvergreen ? "Evergreen 🌲" : "Seasonal 🍂"}
                        </span>
                      </td>

                      {/* 8. Opportunity Level */}
                      <td className="p-3.5">
                        <span className="font-bold text-neutral-900 dark:text-white text-xs">
                          {item.opportunityLevel}
                        </span>
                      </td>

                      {/* 9. Status */}
                      <td className="p-3.5">
                        <span className={`inline-block text-[11px] font-black px-2 py-0.5 rounded border ${
                          item.status.includes("GAP FOUND")
                            ? "bg-emerald-400 text-neutral-950 border-neutral-900 dark:border-slate-700"
                            : item.status.includes("STRONG")
                            ? "bg-amber-300 text-neutral-950 border-neutral-900 dark:border-slate-700"
                            : item.status.includes("MODERATE")
                            ? "bg-neutral-100 dark:bg-slate-800 text-neutral-900 dark:text-slate-200 border-neutral-300 dark:border-slate-700"
                            : "bg-rose-100 dark:bg-rose-950 text-rose-900 dark:text-rose-200 border-rose-300 dark:border-rose-800"
                        }`}>
                          {item.status}
                        </span>
                      </td>

                      {/* 10. Details & Actions */}
                      <td className="p-3.5 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => setSelectedResult(item)}
                            title="Inspect 10 Competitor Titles"
                            className="px-2.5 py-1.5 rounded-xl bg-neutral-100 hover:bg-amber-100 dark:bg-slate-800 dark:hover:bg-amber-950/60 text-neutral-900 dark:text-slate-200 text-xs font-black border-2 border-neutral-900 dark:border-slate-700 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] dark:shadow-none transition-all flex items-center gap-1"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Inspect</span>
                          </button>

                          <button
                            onClick={() => handleSaveKeyword(item)}
                            title={isSaved ? "Saved" : "Save to Watchlist"}
                            className={`p-1.5 rounded-xl border-2 border-neutral-900 dark:border-slate-700 transition-all ${
                              isSaved 
                                ? "bg-amber-400 text-neutral-950 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
                                : "bg-white dark:bg-slate-800 hover:bg-neutral-100 dark:hover:bg-slate-700 text-neutral-700 dark:text-slate-300"
                            }`}
                          >
                            <Bookmark className="w-3.5 h-3.5" />
                          </button>

                          {onInspectXRay && (
                            <button
                              onClick={() => onInspectXRay(item.keyword, "Home & Kitchen")}
                              title="Deep Competitor X-Ray & PPC Intelligence"
                              className="p-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-600 hover:text-white text-indigo-900 dark:text-indigo-300 border-2 border-neutral-900 dark:border-slate-700 transition-colors"
                            >
                              <BarChart3 className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {onOpenListingOptimizer && (
                            <button
                              onClick={() => onOpenListingOptimizer({ keyword: item.keyword, price: item.avgPrice })}
                              title="Generate AI Listing & 249-Byte Search Terms"
                              className="p-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-400 hover:text-neutral-950 text-neutral-900 dark:text-amber-300 border-2 border-neutral-900 dark:border-slate-700 transition-colors"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 hover:text-neutral-950" />
                            </button>
                          )}

                          {onOpenReviewMiner && (
                            <button
                              onClick={() => onOpenReviewMiner({ keyword: item.keyword, category: "Home & Kitchen" })}
                              title="Mine Competitor Review Defects"
                              className="p-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-500 hover:text-white text-rose-900 dark:text-rose-300 border-2 border-neutral-900 dark:border-slate-700 transition-colors"
                            >
                              <Wrench className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {onOpenAlibabaRfq && (
                            <button
                              onClick={() => onOpenAlibabaRfq({ keyword: item.keyword, price: item.avgPrice })}
                              title="Calculate Alibaba RFQ & Freight Specs"
                              className="p-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-600 hover:text-white text-blue-900 dark:text-blue-300 border-2 border-neutral-900 dark:border-slate-700 transition-colors"
                            >
                              <Package className="w-3.5 h-3.5" />
                            </button>
                          )}

                          {onOpenCalculatorWithPrice && (
                            <button
                              onClick={() => onOpenCalculatorWithPrice(item.keyword, item.avgPrice)}
                              title="Model FBA Unit Margin"
                              className="p-1.5 rounded-xl bg-white dark:bg-slate-800 hover:bg-neutral-100 dark:hover:bg-slate-700 text-neutral-900 dark:text-slate-100 border-2 border-neutral-900 dark:border-slate-700"
                            >
                              <DollarSign className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Blue Ocean Relevancy Interpretation Guide (Section 16, 18, 35) */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4 border-t-2 border-neutral-200 dark:border-slate-800">
          <div className="p-4 bg-rose-50 dark:bg-rose-950/40 border-2 border-neutral-900 dark:border-rose-800 rounded-2xl">
            <div className="text-xs font-black uppercase text-rose-950 dark:text-rose-300">70% – 100% Not in Title</div>
            <div className="text-sm font-black text-rose-900 dark:text-rose-200 mt-0.5">🎯 Strong Relevancy Gap (Prime Gap)</div>
            <p className="text-xs text-rose-800 dark:text-rose-400 mt-1 font-medium">
              Amazon is forced to return generic or loosely related products because no dedicated product targets this exact customer search intent.
            </p>
          </div>

          <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border-2 border-neutral-900 dark:border-amber-800 rounded-2xl">
            <div className="text-xs font-black uppercase text-amber-950 dark:text-amber-300">30% – 69% Not in Title</div>
            <div className="text-sm font-black text-amber-900 dark:text-amber-200 mt-0.5">⚡ Moderate Relevancy Gap</div>
            <p className="text-xs text-amber-800 dark:text-amber-400 mt-1 font-medium">
              Partial coverage exists. Opportunity to launch an upgraded formulation, bundle, or better-packaged listing.
            </p>
          </div>

          <div className="p-4 bg-neutral-100 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-2xl">
            <div className="text-xs font-black uppercase text-neutral-800 dark:text-slate-300">0% – 29% Not in Title</div>
            <div className="text-sm font-black text-neutral-900 dark:text-slate-100 mt-0.5">⚠️ Saturated / Low Gap</div>
            <p className="text-xs text-neutral-700 dark:text-slate-400 mt-1 font-medium">
              Marketplace is already well-optimized with direct exact-match competitor listings. High review moat.
            </p>
          </div>
        </div>

      </div>

      {/* Competitor Title Inspector & Blue Ocean Breakdown Modal (Section 15, 27, 28, 35) */}
      {selectedResult && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-neutral-950/80 backdrop-blur-sm dark:bg-black/85 flex items-center justify-center p-4">
          <div 
            className="relative bg-white dark:bg-slate-900 text-neutral-900 dark:text-slate-100 w-full max-w-3xl rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] dark:shadow-none border-2 border-neutral-900 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh]"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="p-6 bg-neutral-900 dark:bg-slate-950 text-white flex items-start justify-between border-b-2 border-neutral-900 dark:border-slate-800 shrink-0">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-400 text-neutral-950">
                    Blue Ocean Relevancy Audit
                  </span>
                  <span className="text-xs font-bold text-neutral-400 dark:text-slate-400">
                    Core Noun: &quot;{selectedResult.coreNoun}&quot;
                  </span>
                </div>
                <h3 className="text-xl font-black text-white tracking-tight">
                  &quot;{selectedResult.keyword}&quot;
                </h3>
                <p className="text-xs text-neutral-300 dark:text-slate-300 font-medium">
                  {selectedResult.details}
                </p>
              </div>

              <button
                onClick={() => setSelectedResult(null)}
                className="p-2 rounded-xl bg-neutral-800 dark:bg-slate-800 border-2 border-neutral-700 dark:border-slate-700 text-neutral-300 hover:text-white"
              >
                ✕
              </button>
            </div>

            {/* Modal Body: First-Page Product Title Breakdown */}
            <div className="p-6 space-y-4 flex-1 overflow-y-auto [-webkit-overflow-scrolling:touch] bg-neutral-50 dark:bg-slate-950">
              
              {/* Mock Fallback Indicator Banner */}
              {selectedResult.isMockFallback && (
                <div className="p-3 bg-amber-100 dark:bg-amber-950/60 border-2 border-amber-400 dark:border-amber-800 rounded-2xl flex items-center gap-2 text-xs font-bold text-amber-950 dark:text-amber-200">
                  <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span><strong>Demo Fixture (Mock Fallback):</strong> Displaying sample product titles because live Amazon SERP probe was not executed or is unavailable.</span>
                </div>
              )}

              {/* Helium 10 & Amazon Brand Analytics (ABA) Calibration Model Card */}
              {selectedResult.searchVolumeEvidence && (
                <div className="p-4 bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-2xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase tracking-wider text-neutral-900 dark:text-white flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                      Helium 10 &amp; Amazon Brand Analytics (ABA) Demand Model
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-purple-100 text-purple-900 border border-purple-300 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800">
                        {selectedResult.searchVolumeEvidence.sfrTier}
                      </span>
                      <span className={`text-[10px] font-black px-2 py-0.5 rounded-full border ${
                        selectedResult.searchVolumeEvidence.confidence.includes('High')
                          ? 'bg-emerald-100 text-emerald-950 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                          : selectedResult.searchVolumeEvidence.confidence.includes('Medium')
                          ? 'bg-blue-100 text-blue-900 border-blue-300 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800'
                          : selectedResult.searchVolumeEvidence.confidence.includes('Long-Tail')
                          ? 'bg-amber-100 text-amber-950 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800'
                          : 'bg-rose-100 text-rose-950 border-rose-300 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800'
                      }`}>
                        {selectedResult.searchVolumeEvidence.confidence}
                      </span>
                    </div>
                  </div>

                  <div className="text-xs text-neutral-700 dark:text-slate-300 font-medium">
                    {selectedResult.searchVolumeEvidence.basis}
                  </div>

                  {/* 4-Metric Grid */}
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2 pt-2 border-t border-neutral-200 dark:border-slate-800 text-[11px]">
                    <div className="p-2 bg-neutral-50 dark:bg-slate-950 rounded-xl border border-neutral-200 dark:border-slate-800">
                      <span className="text-neutral-500 dark:text-slate-400 font-semibold block text-[10px] uppercase">Estimated SFR Rank</span>
                      <strong className="text-purple-900 dark:text-purple-300 text-xs font-black">
                        #{selectedResult.searchVolumeEvidence.estimatedSFR.toLocaleString()}
                      </strong>
                    </div>
                    <div className="p-2 bg-neutral-50 dark:bg-slate-950 rounded-xl border border-neutral-200 dark:border-slate-800">
                      <span className="text-neutral-500 dark:text-slate-400 font-semibold block text-[10px] uppercase">Monthly Searches</span>
                      <strong className="text-neutral-900 dark:text-white text-xs font-black">
                        {selectedResult.estimatedMonthlySearches > 0 
                          ? `${selectedResult.estimatedMonthlySearches.toLocaleString()}/mo` 
                          : '0 (Unindexed)'}
                      </strong>
                    </div>
                    <div className="p-2 bg-neutral-50 dark:bg-slate-950 rounded-xl border border-neutral-200 dark:border-slate-800">
                      <span className="text-neutral-500 dark:text-slate-400 font-semibold block text-[10px] uppercase">Top 3 ASIN Click Share</span>
                      <strong className="text-blue-900 dark:text-blue-300 text-xs font-black">
                        ~{selectedResult.searchVolumeEvidence.top3ClickShareEst}% of Clicks
                      </strong>
                    </div>
                    <div className="p-2 bg-neutral-50 dark:bg-slate-950 rounded-xl border border-neutral-200 dark:border-slate-800">
                      <span className="text-neutral-500 dark:text-slate-400 font-semibold block text-[10px] uppercase">Linguistic Validity</span>
                      <strong className="text-emerald-900 dark:text-emerald-300 text-xs font-black">
                        {selectedResult.searchVolumeEvidence.linguisticValidity}/100 Valid
                      </strong>
                    </div>
                  </div>

                  {/* Relevancy Gap Synergy Callout */}
                  <div className="p-2.5 bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-200 dark:border-amber-800 text-[11px] text-amber-950 dark:text-amber-300 flex items-start gap-2">
                    <Zap className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                    <div>
                      <strong className="font-bold">Relevancy Gap Synergy: </strong>
                      With <strong>{selectedResult.notInTitlePercent}%</strong> of top 10 competitors missing this exact keyword from their titles, 
                      a targeted listing can capture a dominant portion of the <strong>~{selectedResult.searchVolumeEvidence.top3ClickShareEst}%</strong> top-3 click share with minimal PPC ad spend.
                    </div>
                  </div>
                </div>
              )}

              {/* 7-Dimension Explainable Viability Scorecard */}
              {(() => {
                const scorecard = selectedResult.scorecard || calculateViabilityScorecard({
                  searchVolume: selectedResult.estimatedMonthlySearches,
                  notInTitlePercent: selectedResult.notInTitlePercent,
                  avgPrice: selectedResult.avgPrice,
                  profileName: activeProfile
                });
                return (
                  <div className="p-4 bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-2xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-3">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-neutral-200 dark:border-slate-800 pb-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-black uppercase tracking-wider text-neutral-950 dark:text-white">
                            7-Dimension Explainable Scorecard
                          </span>
                          <span className="text-[10px] font-bold px-2 py-0.5 bg-neutral-100 dark:bg-slate-800 text-neutral-700 dark:text-slate-300 rounded-full">
                            {scorecard.modelVersion}
                          </span>
                        </div>
                        <p className="text-[11px] text-neutral-600 dark:text-slate-400 mt-0.5">
                          Configurable weighting profiles and conservative uncertainty validation.
                        </p>
                      </div>

                      {/* Weighting Profile Selector */}
                      <div className="flex items-center gap-1.5">
                        <label className="text-[11px] font-bold text-neutral-700 dark:text-slate-300">Profile:</label>
                        <select
                          value={activeProfile}
                          onChange={(e) => setActiveProfile(e.target.value as ScoringProfileName)}
                          className="text-xs font-bold bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl px-2.5 py-1 text-neutral-900 dark:text-slate-100"
                        >
                          {Object.values(WEIGHTING_PROFILES).map((p) => (
                            <option key={p.name} value={p.name}>{p.label}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Missing Evidence / Uncertainty Warnings */}
                    {scorecard.missingEvidenceWarnings.length > 0 && (
                      <div className="p-2.5 bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-800 rounded-xl text-[11px] text-rose-900 dark:text-rose-300 space-y-1">
                        <strong className="font-bold block flex items-center gap-1">
                          <ShieldAlert className="w-3.5 h-3.5 text-rose-700 dark:text-rose-400" />
                          Evidence & Uncertainty Warnings:
                        </strong>
                        <ul className="list-disc list-inside space-y-0.5">
                          {scorecard.missingEvidenceWarnings.map((warn, i) => (
                            <li key={i}>{warn}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Dimensions Breakdown Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {(Object.values(scorecard.dimensions) as ScorecardDimensionScore[]).map((dim) => (
                        <div key={dim.dimensionKey} className="p-2.5 bg-neutral-50 dark:bg-slate-950 rounded-xl border border-neutral-200 dark:border-slate-800 space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-neutral-900 dark:text-slate-200">{dim.dimensionLabel}</span>
                            <span className="font-black text-amber-600 dark:text-amber-400">
                              {dim.pointsAwarded} / {dim.maxPoints} pts
                            </span>
                          </div>
                          <div className="text-[10px] text-neutral-600 dark:text-slate-400 flex items-center justify-between">
                            <span>Raw: {dim.rawScore}/100 (w: {Math.round(dim.weight * 100)}%)</span>
                            <span className="font-semibold text-neutral-700 dark:text-slate-300">Source: {dim.source}</span>
                          </div>
                          <p className="text-[10px] text-neutral-500 dark:text-slate-400 italic truncate" title={dim.explanation}>
                            {dim.explanation}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              <div className="flex items-center justify-between">
                <h4 className="text-xs font-black uppercase tracking-wider text-neutral-900 dark:text-white">
                  First Page Search Results ({selectedResult.analyzedProductsCount} Products Sampled)
                </h4>
                <span className="text-xs font-bold text-neutral-700 dark:text-slate-300">
                  {selectedResult.productsWithoutKeywordCount} missing exact keyword ({selectedResult.notInTitlePercent}% Gap)
                </span>
              </div>

              <div className="space-y-2.5">
                {selectedResult.sampleTitles.map((prod, idx) => {
                  const matchRes = classifyTitleMatchTier(prod.title, selectedResult.keyword);
                  const matchedStemsSet = new Set(matchRes.matchedStems);

                  // Break title into words for inline highlighting
                  const titleWords = prod.title.split(/(\s+)/);

                  return (
                    <div
                      key={idx}
                      className={`p-3.5 rounded-2xl border-2 border-neutral-900 dark:border-slate-800 flex items-start justify-between gap-3 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none ${
                        matchRes.tier === 1 || matchRes.tier === 2
                          ? "bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800"
                          : matchRes.tier === 3
                          ? "bg-amber-50/70 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800"
                          : "bg-white dark:bg-slate-900"
                      }`}
                    >
                      <div className="space-y-2 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-neutral-200 dark:bg-slate-800 text-neutral-800 dark:text-slate-300">
                            #{idx + 1}
                          </span>

                          <span className={`inline-flex items-center gap-1 text-[10px] font-black px-2 py-0.5 rounded-full ${
                            matchRes.tier === 1
                              ? "bg-emerald-300 text-emerald-950 dark:bg-emerald-900 dark:text-emerald-100"
                              : matchRes.tier === 2
                              ? "bg-blue-200 text-blue-950 dark:bg-blue-900 dark:text-blue-100"
                              : matchRes.tier === 3
                              ? "bg-amber-200 text-amber-950 dark:bg-amber-950 dark:text-amber-200"
                              : "bg-rose-200 text-rose-950 dark:bg-rose-950 dark:text-rose-200"
                          }`}>
                            {matchRes.tier === 1 && <CheckCircle2 className="w-3 h-3 text-emerald-800 dark:text-emerald-300" />}
                            {matchRes.tier === 2 && <CheckCircle2 className="w-3 h-3 text-blue-800 dark:text-blue-300" />}
                            {matchRes.tier === 3 && <XCircle className="w-3 h-3 text-amber-800 dark:text-amber-300" />}
                            {matchRes.tier === 4 && <XCircle className="w-3 h-3 text-rose-800 dark:text-rose-300" />}
                            {matchRes.matchType} (Weight: {matchRes.matchWeight})
                          </span>

                          {prod.sponsored && (
                            <span className="text-[9px] uppercase font-bold text-neutral-500 dark:text-slate-400 bg-neutral-200 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                              Sponsored Ad
                            </span>
                          )}
                        </div>

                        {/* Highlighted Title String */}
                        <p className="text-xs font-bold text-neutral-900 dark:text-slate-100 leading-relaxed">
                          {titleWords.map((part, pIdx) => {
                            if (!part.trim()) return part;
                            const wordClean = part.toLowerCase().replace(/[^a-z0-9]/g, "");
                            const wordStem = wordClean ? stemWord(wordClean) : "";
                            const isMatch = wordStem && matchedStemsSet.has(wordStem);

                            return isMatch ? (
                              <mark
                                key={pIdx}
                                className="bg-emerald-200 text-emerald-950 dark:bg-emerald-900/80 dark:text-emerald-100 px-1 py-0.5 rounded font-black border-b-2 border-emerald-500"
                              >
                                {part}
                              </mark>
                            ) : (
                              <span key={pIdx}>{part}</span>
                            );
                          })}
                        </p>

                        {/* Token Audit Pills (Matched Green, Missing Red) */}
                        <div className="flex items-center gap-1.5 flex-wrap pt-1 text-[10px]">
                          <span className="font-bold text-neutral-500 dark:text-slate-400">Tokens:</span>
                          {matchRes.matchedStems.map((s, sIdx) => (
                            <span key={`m-${sIdx}`} className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 font-bold">
                              ✓ {s}
                            </span>
                          ))}
                          {matchRes.missingStems.map((s, sIdx) => (
                            <span key={`x-${sIdx}`} className="px-2 py-0.5 rounded bg-rose-100 dark:bg-rose-950 text-rose-900 dark:text-rose-300 border border-rose-300 dark:border-rose-800 font-bold">
                              ✗ {s}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div className="text-sm font-black text-neutral-900 dark:text-white">{formatCurrency(prod.price)}</div>
                        <div className="text-[11px] text-neutral-600 dark:text-slate-400 font-semibold">{prod.rating} ★ ({formatNumber(prod.reviewCount)})</div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-white dark:bg-slate-900 border-t-2 border-neutral-900 dark:border-slate-800 flex items-center justify-between shrink-0">
              <div className="text-xs font-bold text-neutral-700 dark:text-slate-300">
                Viability Score: <strong className="text-amber-600 dark:text-amber-400">{selectedResult.viabilityScore}/100</strong>
              </div>
              <div className="flex items-center gap-2">
                {onOpenCalculatorWithPrice && (
                  <button
                    onClick={() => {
                      onOpenCalculatorWithPrice(selectedResult.keyword, selectedResult.avgPrice);
                      setSelectedResult(null);
                    }}
                    className="px-4 py-2 bg-amber-400 hover:bg-amber-300 text-neutral-950 text-xs font-black uppercase rounded-xl border-2 border-neutral-900 dark:border-slate-800 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none min-h-[44px]"
                  >
                    Simulate FBA Margins &rarr;
                  </button>
                )}
                <button
                  onClick={() => setSelectedResult(null)}
                  className="px-4 py-2 bg-neutral-900 dark:bg-slate-800 text-white text-xs font-bold rounded-xl min-h-[44px]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Privacy & Safe Sharing Checklist Modal (Section 72-99) */}
      {showPrivacyModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-neutral-950/80 backdrop-blur-sm dark:bg-black/85 flex items-center justify-center p-4">
          <div 
            className="relative bg-white dark:bg-slate-900 text-neutral-900 dark:text-slate-100 w-full max-w-2xl rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] dark:shadow-none border-2 border-neutral-900 dark:border-slate-800 overflow-hidden flex flex-col my-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 bg-neutral-900 dark:bg-slate-950 text-white flex items-center justify-between border-b-2 border-neutral-900 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-emerald-400 text-neutral-950 flex items-center justify-center font-black">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-black text-white">Privacy &amp; Security Compliance</h3>
                  <p className="text-xs text-neutral-300 dark:text-slate-300">Sections 72 – 99 Specification Verification</p>
                </div>
              </div>
              <button
                onClick={() => setShowPrivacyModal(false)}
                className="p-2 rounded-xl bg-neutral-800 dark:bg-slate-800 text-neutral-300 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto text-xs text-neutral-800 dark:text-slate-200 bg-neutral-50 dark:bg-slate-950">
              <div className="p-4 bg-emerald-50 dark:bg-emerald-950/40 border-2 border-neutral-900 dark:border-emerald-800 rounded-2xl space-y-1">
                <div className="font-black text-emerald-950 dark:text-emerald-300 uppercase text-xs">Security Promise</div>
                <p className="text-neutral-800 dark:text-slate-200 leading-relaxed font-medium">
                  Amazon Gap Finder is designed to minimize exposure of the user&apos;s device, network, credentials, and Amazon account by using a local-first, unauthenticated research architecture. It does not access Seller Central credentials or reuse authenticated Amazon sessions.
                </p>
              </div>

              <div className="space-y-2">
                <div className="font-black uppercase tracking-wider text-neutral-900 dark:text-white">
                  Data-Minimization &amp; Export Verification (Section 72.1):
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] font-bold">
                  <div className="p-2 bg-neutral-100 dark:bg-slate-900 rounded-xl border border-neutral-300 dark:border-slate-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>0 IP / MAC Addresses in Exports</span>
                  </div>
                  <div className="p-2 bg-neutral-100 dark:bg-slate-900 rounded-xl border border-neutral-300 dark:border-slate-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>0 Device / Machine GUID Fingerprints</span>
                  </div>
                  <div className="p-2 bg-neutral-100 dark:bg-slate-900 rounded-xl border border-neutral-300 dark:border-slate-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>0 Seller Central Credentials Required</span>
                  </div>
                  <div className="p-2 bg-neutral-100 dark:bg-slate-900 rounded-xl border border-neutral-300 dark:border-slate-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>0 Amazon Cookies Reused</span>
                  </div>
                  <div className="p-2 bg-neutral-100 dark:bg-slate-900 rounded-xl border border-neutral-300 dark:border-slate-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>Sanitized CSV Sharing Layer</span>
                  </div>
                  <div className="p-2 bg-neutral-100 dark:bg-slate-900 rounded-xl border border-neutral-300 dark:border-slate-800 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span>No Mandatory Telemetry</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-4 bg-white dark:bg-slate-900 border-t-2 border-neutral-900 dark:border-slate-800 flex justify-end">
              <button
                onClick={() => setShowPrivacyModal(false)}
                className="px-5 py-2.5 bg-neutral-900 dark:bg-slate-800 text-white text-xs font-black uppercase rounded-xl"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Chrome Extension & Supabase Architecture Modal */}
      {showExtensionModal && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-neutral-950/80 backdrop-blur-sm dark:bg-black/85 flex items-center justify-center p-4">
          <div 
            className="relative bg-white dark:bg-slate-900 text-neutral-900 dark:text-slate-100 w-full max-w-3xl rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] dark:shadow-none border-2 border-neutral-900 dark:border-slate-800 overflow-hidden flex flex-col my-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 bg-indigo-900 dark:bg-slate-950 text-white flex items-center justify-between border-b-2 border-neutral-900 dark:border-slate-800">
              <div className="w-10 h-10 rounded-2xl bg-amber-400 text-neutral-950 flex items-center justify-center font-black">
                <Cpu className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-black text-white">Client-Side Distributed Scraper &amp; Extension (Manifest V3)</h3>
                <p className="text-xs text-indigo-200 dark:text-indigo-300">Scale to 1,000 users at $29.99/mo with zero proxy cost</p>
              </div>
              <button
                onClick={() => setShowExtensionModal(false)}
                className="p-2 rounded-xl bg-indigo-800 dark:bg-slate-800 text-indigo-200 hover:text-white"
              >
                ✕
              </button>
            </div>

            <div className="p-6 space-y-5 max-h-[65vh] overflow-y-auto text-xs text-neutral-800 dark:text-slate-200 bg-neutral-50 dark:bg-slate-950">
              <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border-2 border-neutral-900 dark:border-amber-800 rounded-2xl space-y-2">
                <div className="font-black text-amber-950 dark:text-amber-300 uppercase text-xs flex items-center gap-2">
                  <Zap className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span>Why Client-Side Distributed Scraping?</span>
                </div>
                <p className="text-neutral-800 dark:text-slate-200 leading-relaxed font-medium">
                  Server-side Playwright scrapers require expensive residential proxies and get blocked by DataDome/PerimeterX within hours. By shifting execution to the customer&apos;s local Chrome Extension (Manifest V3), each user scrapes Amazon using their own native residential IP and browser fingerprint with zero server overhead.
                </p>
              </div>

              <div className="space-y-3">
                <h4 className="font-black text-sm text-neutral-900 dark:text-white uppercase">1. Manifest V3 &amp; Service Worker</h4>
                <div className="bg-neutral-900 dark:bg-slate-900 text-emerald-400 border border-slate-800 p-4 rounded-2xl font-mono text-[11px] overflow-x-auto">
                  {`{
  "manifest_version": 3,
  "name": "Amazon Blue Ocean Hunter",
  "version": "1.0.0",
  "permissions": ["storage", "scripting", "activeTab"],
  "host_permissions": ["https://*.amazon.com/*"],
  "background": { "service_worker": "background.js" },
  "action": { "default_popup": "popup.html" }
}`}
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="font-black text-sm text-neutral-900 dark:text-white uppercase">2. Supabase DB &amp; Credit Gating</h4>
                <p className="text-neutral-700 dark:text-slate-300 font-medium">
                  Supabase stores user subscription status (`profiles`), daily scan limits (`scan_credits`), and saved keywords (`saved_keywords`). Stripe webhooks automatically upgrade users upon $29.99/mo payment.
                </p>
                <div className="bg-neutral-900 dark:bg-slate-900 text-purple-300 border border-slate-800 p-4 rounded-2xl font-mono text-[11px] overflow-x-auto">
                  {`create table public.saved_keywords (
  id uuid default uuid_generate_v4() primary key,
  user_id uuid references public.profiles(id) on delete cascade not null,
  keyword text not null,
  relevancy_gap_percentage decimal(5,2) default 0.00,
  a9_vulnerability_score decimal(5,2) default 0.00,
  s1688_sourcing_cost decimal(10,2) default 0.00
);`}
                </div>
              </div>
            </div>

            <div className="p-4 bg-white dark:bg-slate-900 border-t-2 border-neutral-900 dark:border-slate-800 flex justify-between items-center">
              <span className="text-[11px] font-bold text-neutral-600 dark:text-slate-400">Ready to deploy with Vercel + Supabase + Chrome Web Store</span>
              <button
                onClick={() => setShowExtensionModal(false)}
                className="px-5 py-2.5 bg-neutral-900 dark:bg-slate-800 text-white text-xs font-black uppercase rounded-xl"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Upgrade Modal */}
      {showUpgradeModal && (
        <div className="fixed inset-0 z-50 bg-neutral-950/80 backdrop-blur-sm dark:bg-black/85 flex items-center justify-center p-4">
          <div 
            className="relative bg-white dark:bg-slate-900 text-neutral-900 dark:text-slate-100 w-full max-w-md rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] dark:shadow-none border-2 border-neutral-900 dark:border-slate-800 overflow-hidden p-6 sm:p-8 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 text-amber-600 dark:text-amber-400">
              <ShieldAlert className="w-8 h-8" />
              <h3 className="text-xl font-black text-neutral-900 dark:text-white">Daily Scan Limit Reached</h3>
            </div>
            <p className="text-sm text-neutral-700 dark:text-slate-300 font-medium leading-relaxed">
              You have used all your free daily scans. Upgrade to Pro ($29.99/mo) for unlimited protected proxy searches, priority 1688 sourcing matching, and automated A9 vulnerability scoring.
            </p>
            <div className="flex flex-col gap-3 pt-2">
              <button
                onClick={() => {
                  alert("Redirecting to Stripe Checkout ($29.99/mo)...");
                  setShowUpgradeModal(false);
                }}
                className="w-full py-3.5 bg-purple-600 hover:bg-purple-500 text-white font-black uppercase tracking-tight rounded-2xl border-2 border-neutral-900 dark:border-slate-700 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] dark:shadow-none transition-all"
              >
                Upgrade to Pro ($29.99/mo)
              </button>
              <button
                onClick={() => setShowUpgradeModal(false)}
                className="w-full py-3 bg-neutral-100 dark:bg-slate-800 hover:bg-neutral-200 dark:hover:bg-slate-700 text-neutral-900 dark:text-slate-100 font-bold rounded-2xl border-2 border-neutral-900 dark:border-slate-700 transition-all text-xs uppercase"
              >
                Close &amp; Wait for Reset
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
