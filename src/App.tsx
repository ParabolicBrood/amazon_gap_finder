import React, { useState, useEffect, useMemo } from "react";
import { 
  Compass, 
  Sparkles, 
  Layers, 
  TrendingUp, 
  DollarSign, 
  ShieldCheck, 
  Search, 
  ArrowRight,
  Bookmark,
  Scale,
  Plus,
  Crosshair,
  Lightbulb
} from "lucide-react";
import { Navbar } from "./components/Navbar";
import { MobileBottomNavbar } from "./components/MobileBottomNavbar";
import { BlueOceanRelevancyGapView } from "./components/BlueOceanRelevancyGapView";
import { NicheFilterBar } from "./components/NicheFilterBar";
import { NicheCard } from "./components/NicheCard";
import { NicheDetailModal } from "./components/NicheDetailModal";
import { WatchlistView } from "./components/WatchlistView";
import { ProTipsDrawer } from "./components/ProTipsDrawer";
import { EvidenceLedgerModal } from "./components/EvidenceLedgerModal";

// Code-split heavy views and modals for runtime performance & minimal entry bundle size
const AutoPilotHunterView = React.lazy(() => import("./components/AutoPilotHunterView").then(m => ({ default: m.AutoPilotHunterView })));
const ASINReverseAuditor = React.lazy(() => import("./components/ASINReverseAuditor").then(m => ({ default: m.ASINReverseAuditor })));
const FBAStandaloneCalculator = React.lazy(() => import("./components/FBAStandaloneCalculator").then(m => ({ default: m.FBAStandaloneCalculator })));
const CompetitorXRayPpcInspector = React.lazy(() => import("./components/xray/CompetitorXRayPpcInspector").then(m => ({ default: m.CompetitorXRayPpcInspector })));
const RevenueFunnelForecastView = React.lazy(() => import("./components/RevenueFunnelForecastView").then(m => ({ default: m.RevenueFunnelForecastView })));
const OpportunityValidationWorkflowView = React.lazy(() => import("./components/OpportunityValidationWorkflowView").then(m => ({ default: m.OpportunityValidationWorkflowView })));
const SettingsView = React.lazy(() => import("./components/SettingsView").then(m => ({ default: m.SettingsView })));
const DurableMonitoringView = React.lazy(() => import("./components/DurableMonitoringView").then(m => ({ default: m.DurableMonitoringView })));
const AIGapScannerModal = React.lazy(() => import("./components/AIGapScannerModal").then(m => ({ default: m.AIGapScannerModal })));
const ListingOptimizerModal = React.lazy(() => import("./components/ListingOptimizerModal").then(m => ({ default: m.ListingOptimizerModal })));
const ReviewDefectMinerModal = React.lazy(() => import("./components/ReviewDefectMinerModal").then(m => ({ default: m.ReviewDefectMinerModal })));
const AlibabaRfqModal = React.lazy(() => import("./components/AlibabaRfqModal").then(m => ({ default: m.AlibabaRfqModal })));
const CsvDataImporterModal = React.lazy(() => import("./components/CsvDataImporterModal").then(m => ({ default: m.CsvDataImporterModal })));
const NicheComparisonModal = React.lazy(() => import("./components/NicheComparisonModal").then(m => ({ default: m.NicheComparisonModal })));
import { SEED_NICHES } from "./data/seedNiches";
import { NicheOpportunity, FilterState, ActiveTab, BlueOceanKeywordResult } from "./types";
import { dispatchBlueOceanGap } from "./services/webhookService";

const LOCAL_STORAGE_KEY_NICHES = "amazon_gap_finder_custom_niches";
const LOCAL_STORAGE_KEY_SAVED = "amazon_gap_finder_saved_ids";
const LOCAL_STORAGE_KEY_NOTES = "amazon_gap_finder_niche_notes";

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('relevancy-gap');
  const [marketplace, setMarketplace] = useState("US");
  const [searchQuery, setSearchQuery] = useState("");
  const [xrayKeyword, setXrayKeyword] = useState("bamboo matcha whisk");
  const [xrayCategory, setXrayCategory] = useState("Home & Kitchen");
  const [isAIScannerOpen, setIsAIScannerOpen] = useState(false);
  const [selectedNiche, setSelectedNiche] = useState<NicheOpportunity | null>(null);
  const [isEvidenceLedgerOpen, setIsEvidenceLedgerOpen] = useState(false);
  const [evidenceLedgerItem, setEvidenceLedgerItem] = useState<any | null>(null);
  const [comparedNicheIds, setComparedNicheIds] = useState<string[]>([]);
  const [isCompareModalOpen, setIsCompareModalOpen] = useState(false);

  // AI Prescriptive Intelligence Modals State
  const [isListingOptimizerOpen, setIsListingOptimizerOpen] = useState(false);
  const [listingOptimizerParams, setListingOptimizerParams] = useState<any>(null);

  const [isReviewMinerOpen, setIsReviewMinerOpen] = useState(false);
  const [reviewMinerParams, setReviewMinerParams] = useState<any>(null);

  const [isAlibabaRfqOpen, setIsAlibabaRfqOpen] = useState(false);
  const [alibabaRfqParams, setAlibabaRfqParams] = useState<any>(null);

  const [isCsvImporterOpen, setIsCsvImporterOpen] = useState(false);
  const [importedGaps, setImportedGaps] = useState<BlueOceanKeywordResult[]>([]);
  const [isProTipsOpen, setIsProTipsOpen] = useState(false);

  // Saved IDs & Notes in local storage
  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY_SAVED);
      return stored ? JSON.parse(stored) : ["niche-1", "niche-2"];
    } catch {
      return ["niche-1", "niche-2"];
    }
  });

  const [nicheNotes, setNicheNotes] = useState<Record<string, string>>(() => {
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY_NOTES);
      return stored ? JSON.parse(stored) : {
        "niche-1": "FBA Opportunity Verified: High demand, low review barrier (142 avg reviews), 43.6% net margin. Sourced 3 vetted suppliers on Alibaba for CNC aluminum puck dock.",
        "niche-2": "High-Growth Sports Niche: Pre-measured tungsten balance weights with high search velocity (115% YoY) and 49.3% net profit margin."
      };
    } catch {
      return {};
    }
  });

  // All niches combined (seed + user-scanned)
  const [allNiches, setAllNiches] = useState<NicheOpportunity[]>(() => {
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY_NICHES);
      const custom: NicheOpportunity[] = stored ? JSON.parse(stored) : [];
      return [...SEED_NICHES, ...custom];
    } catch {
      return SEED_NICHES;
    }
  });

  // Filter state
  const [filters, setFilters] = useState<FilterState>({
    category: "All Categories",
    gapType: "All Gaps",
    competitionLevel: "All Levels",
    minMargin: 0,
    minSearchVolume: 0,
    minPrice: 0,
    maxPrice: 150,
    maxReviews: 1000,
    searchQuery: "",
    sortBy: "score",
  });

  // Sync searchQuery between navbar and filter
  useEffect(() => {
    setFilters(prev => ({ ...prev, searchQuery }));
  }, [searchQuery]);

  // Sync to local storage
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY_SAVED, JSON.stringify(savedIds));
    } catch (e) {
      console.error(e);
    }
  }, [savedIds]);

  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY_NOTES, JSON.stringify(nicheNotes));
    } catch (e) {
      console.error(e);
    }
  }, [nicheNotes]);

  // Handle bookmark toggle
  const handleToggleBookmark = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSavedIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  // Update private notes
  const handleUpdateNotes = (id: string, notes: string) => {
    setNicheNotes(prev => ({ ...prev, [id]: notes }));
  };

  // Import Workspace from JSON
  const handleImportWorkspace = (data: { savedNiches: NicheOpportunity[]; nicheNotes: Record<string, string> }) => {
    try {
      const newNichesMap = new Map(allNiches.map(n => [n.id, n]));
      data.savedNiches.forEach(n => {
        newNichesMap.set(n.id, n);
      });
      const updatedAllNiches: NicheOpportunity[] = Array.from(newNichesMap.values()) as NicheOpportunity[];
      setAllNiches(updatedAllNiches);
      try {
        const customOnly = updatedAllNiches.filter((n: NicheOpportunity) => !SEED_NICHES.some(s => s.id === n.id));
        localStorage.setItem(LOCAL_STORAGE_KEY_NICHES, JSON.stringify(customOnly));
      } catch (e) {
        console.error(e);
      }

      const importedSavedIds = data.savedNiches.map(n => n.id);
      setSavedIds(importedSavedIds);

      if (data.nicheNotes) {
        setNicheNotes(prev => ({ ...prev, ...data.nicheNotes }));
      }
      alert(`Successfully imported workspace with ${importedSavedIds.length} FBA opportunities!`);
    } catch (e) {
      console.error(e);
      alert("Error importing workspace JSON data.");
    }
  };

  // Handle newly discovered AI niches
  const handleNichesDiscovered = (newNiches: NicheOpportunity[]) => {
    setAllNiches(prev => {
      const filteredNew = newNiches.filter(n => !prev.some(p => p.id === n.id));
      const combined = [...filteredNew, ...prev];
      try {
        const customOnly = combined.filter(n => !SEED_NICHES.some(s => s.id === n.id));
        localStorage.setItem(LOCAL_STORAGE_KEY_NICHES, JSON.stringify(customOnly));
      } catch (e) {
        console.error(e);
      }
      return combined;
    });

    if (newNiches.length > 0) {
      setSelectedNiche(newNiches[0]);
    }
  };

  // Handle Compare toggle
  const handleToggleCompare = (id: string) => {
    setComparedNicheIds(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  // Convert and save discovered Blue Ocean / Auto-Pilot Gap to Watchlist & Niche database
  const handleSaveBlueOceanGapToWatchlist = (result: BlueOceanKeywordResult) => {
    const id = `gap-${result.id || Date.now()}`;
    const price = result.avgPrice || 34.99;
    const fob = Math.max(3, Math.round(price * 0.18 * 100) / 100);
    const shipping = Math.max(1.5, Math.round(price * 0.08 * 100) / 100);
    const referral = Math.round(price * 0.15 * 100) / 100;
    const fulfillment = Math.max(4.5, Math.round(price * 0.18 * 100) / 100);
    const ppc = Math.max(2, Math.round(price * 0.09 * 100) / 100);
    const netProfit = Math.round((price - fob - shipping - referral - fulfillment - ppc) * 100) / 100;
    const margin = Math.round((netProfit / price) * 100);
    const roi = Math.round((netProfit / (fob + shipping)) * 100);

    const newNiche: NicheOpportunity = {
      id,
      title: `${result.keyword.charAt(0).toUpperCase() + result.keyword.slice(1)} (Relevancy Gap)`,
      category: result.category || "Home & Kitchen",
      subCategory: "Autopilot Gap Opportunity",
      opportunityScore: result.viabilityScore,
      gapType: "Listing Quality Gap",
      summary: `Discovered by Auto-Pilot Hunter. ${result.notInTitlePercent}% of page-1 competitor titles fail to include this exact search phrase despite ${result.estimatedMonthlySearches.toLocaleString()} searches/mo (SFR #${result.estimatedSearchFrequencyRank?.toLocaleString() || 'N/A'}).`,
      monthlySearchVolume: result.estimatedMonthlySearches,
      searchTrendPercentage: 42,
      avgMonthlyRevenue: Math.round(result.estimatedMonthlySearches * 1.8),
      avgSellingPrice: price,
      avgReviewsTop10: 180,
      avgRatingTop10: 4.1,
      brandDominancePercent: 22,
      competitionLevel: result.notInTitlePercent >= 70 ? 'Very Low' : 'Low',
      unitEconomics: {
        sellingPrice: price,
        cogsFOB: fob,
        shippingDDP: shipping,
        fbaReferralFee: referral,
        fbaFulfillmentFee: fulfillment,
        estimatedPpcCostPerSale: ppc,
        netProfitPerUnit: netProfit,
        netProfitMargin: margin,
        roiPercentage: roi,
        fbaSizeTier: "Large Standard",
        packageWeightLbs: 1.2
      },
      reviewFlaws: [
        {
          flaw: "Competitor Title Mismatch & Keyword Irrelevancy",
          percentageOfComplaints: result.notInTitlePercent,
          solutionBlueprint: `Target exact keyword "${result.keyword}" in title and root index to capture ~${result.searchVolumeEvidence?.top3ClickShareEst || 50}% of top 3 click share.`
        }
      ],
      sourcingSpecs: {
        targetFobPrice: `$${fob.toFixed(2)} - $${(fob * 1.25).toFixed(2)}`,
        suggestedMoq: 500,
        primaryMaterials: ["Commercial Grade Materials", "Precision Machined"],
        leadTimeDays: 25,
        supplierSearchKeywords: [result.coreNoun || result.keyword, "OEM manufacturer"],
        qualityChecklist: ["Exact dimensional tolerance", "Barcode verification", "Drop-test packaging"]
      },
      topKeywords: [
        {
          keyword: result.keyword,
          searchVolume: result.estimatedMonthlySearches,
          cpcBid: 0.85,
          competitionRating: result.notInTitlePercent >= 70 ? "Low" : "Moderate"
        }
      ],
      launchStrategy: {
        optimizedTitle: `${result.keyword.toUpperCase()} - Premium Quality & Ergonomic Design`,
        bulletPoints: [
          `Engineered specifically for ${result.keyword} demands`,
          "Premium durability and high-margin finish",
          "100% Satisfaction guarantee with FBA fast shipping"
        ],
        differentiationAngle: "First exact-match optimized listing in a high-demand relevancy void",
        initialReviewTarget: 25
      }
    };

    setAllNiches(prev => {
      if (prev.some(n => n.id === id || n.title.toLowerCase().includes(result.keyword.toLowerCase()))) {
        return prev;
      }
      const updated = [newNiche, ...prev];
      try {
        const customOnly = updated.filter(n => !SEED_NICHES.some(s => s.id === n.id));
        localStorage.setItem(LOCAL_STORAGE_KEY_NICHES, JSON.stringify(customOnly));
      } catch (e) {
        console.error(e);
      }
      return updated;
    });

    setSavedIds(prev => prev.includes(id) ? prev : [...prev, id]);

    // Automatically trigger configured webhook integrations
    dispatchBlueOceanGap(result).catch(err => {
      console.error("Webhook dispatch error:", err);
    });
  };

  // Filter and Sort Niches
  const filteredNiches = useMemo(() => {
    return allNiches.filter(n => {
      // Category
      if (filters.category !== "All Categories" && n.category !== filters.category) {
        return false;
      }
      // Gap Type
      if (filters.gapType !== "All Gaps" && n.gapType !== filters.gapType) {
        return false;
      }
      // Competition Level
      if (filters.competitionLevel !== "All Levels" && n.competitionLevel !== filters.competitionLevel) {
        return false;
      }
      // Min Margin
      if (filters.minMargin > 0 && n.unitEconomics.netProfitMargin < filters.minMargin) {
        return false;
      }
      // Min Search Volume
      if (filters.minSearchVolume > 0 && n.monthlySearchVolume < filters.minSearchVolume) {
        return false;
      }
      // Min Est Revenue
      if (filters.minEstRevenue && filters.minEstRevenue > 0 && n.avgMonthlyRevenue < filters.minEstRevenue) {
        return false;
      }
      // Max Reviews
      if (filters.maxReviews < 1000 && n.avgReviewsTop10 > filters.maxReviews) {
        return false;
      }
      // Quick Wins filter: <100 reviews and >40% profit margin
      if (filters.quickWinsOnly) {
        if (n.avgReviewsTop10 >= 100 || n.unitEconomics.netProfitMargin <= 40) {
          return false;
        }
      }
      // Launch Difficulty Tier
      if (filters.launchDifficultyTier && filters.launchDifficultyTier !== "All Tiers") {
        if (filters.launchDifficultyTier === "Easy" && n.avgReviewsTop10 > 200) return false;
        if (filters.launchDifficultyTier === "Moderate" && (n.avgReviewsTop10 <= 200 || n.avgReviewsTop10 > 500)) return false;
        if (filters.launchDifficultyTier === "Competitive" && n.avgReviewsTop10 <= 500) return false;
      }
      // Search query
      if (filters.searchQuery.trim()) {
        const q = filters.searchQuery.toLowerCase();
        const matchesTitle = n.title.toLowerCase().includes(q);
        const matchesSummary = n.summary.toLowerCase().includes(q);
        const matchesCat = n.category.toLowerCase().includes(q);
        const matchesKw = n.topKeywords.some(k => k.keyword.toLowerCase().includes(q));
        const matchesFlaw = n.reviewFlaws.some(f => f.flaw.toLowerCase().includes(q) || f.solutionBlueprint.toLowerCase().includes(q));
        if (!matchesTitle && !matchesSummary && !matchesCat && !matchesKw && !matchesFlaw) {
          return false;
        }
      }
      return true;
    }).sort((a, b) => {
      if (filters.sortBy === 'margin') {
        return b.unitEconomics.netProfitMargin - a.unitEconomics.netProfitMargin;
      }
      if (filters.sortBy === 'volume') {
        return b.monthlySearchVolume - a.monthlySearchVolume;
      }
      if (filters.sortBy === 'revenue') {
        return b.avgMonthlyRevenue - a.avgMonthlyRevenue;
      }
      if (filters.sortBy === 'velocity') {
        return (b.avgMonthlyRevenue / b.avgSellingPrice) - (a.avgMonthlyRevenue / a.avgSellingPrice);
      }
      if (filters.sortBy === 'competition') {
        return a.avgReviewsTop10 - b.avgReviewsTop10;
      }
      return b.opportunityScore - a.opportunityScore;
    });
  }, [allNiches, filters]);

  // Saved niches with notes attached
  const savedNiches = useMemo(() => {
    return allNiches
      .filter(n => savedIds.includes(n.id))
      .map(n => ({ ...n, notes: nicheNotes[n.id] || "" }));
  }, [allNiches, savedIds, nicheNotes]);

  // Compared niches
  const comparedNiches = useMemo(() => {
    return allNiches.filter(n => comparedNicheIds.includes(n.id));
  }, [allNiches, comparedNicheIds]);

  return (
    <div className="min-h-screen bg-neutral-100 text-neutral-900 flex flex-col font-sans antialiased selection:bg-amber-300">
      
      {/* Top Navigation */}
      <Navbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        watchlistCount={savedIds.length}
        openAIGapScanner={() => setIsAIScannerOpen(true)}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
        marketplace={marketplace}
        setMarketplace={setMarketplace}
        onUpgradeClick={() => alert("Redirecting to Stripe Checkout ($29.99/mo)...")}
      />

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <React.Suspense fallback={
          <div className="py-20 text-center font-bold text-neutral-500 animate-pulse">
            Loading Module...
          </div>
        }>
          {/* VIEW 0: BLUE OCEAN METHOD RELEVANCY GAP FINDER (PRIMARY ENGINE) */}
          {activeTab === 'relevancy-gap' && (
            <BlueOceanRelevancyGapView
              onOpenCalculatorWithPrice={(_kw, _price) => {
                setActiveTab('calculator');
              }}
              onBookmarkKeyword={handleSaveBlueOceanGapToWatchlist}
              onSwitchToAutoPilot={() => setActiveTab('autopilot-hunter')}
              onInspectXRay={(kw, cat) => {
                setXrayKeyword(kw);
                setXrayCategory(cat || "Home & Kitchen");
                setActiveTab('xray-ppc');
              }}
              onOpenListingOptimizer={(params) => {
                setListingOptimizerParams(params);
                setIsListingOptimizerOpen(true);
              }}
              onOpenReviewMiner={(params) => {
                setReviewMinerParams(params);
                setIsReviewMinerOpen(true);
              }}
              onOpenAlibabaRfq={(params) => {
                setAlibabaRfqParams(params);
                setIsAlibabaRfqOpen(true);
              }}
              onOpenCsvImporter={() => setIsCsvImporterOpen(true)}
              externalImportedResults={importedGaps}
            />
          )}

          {/* VIEW 0.5: AUTONOMOUS AUTO-PILOT PRODUCT & RELEVANCY GAP HUNTER */}
          {activeTab === 'autopilot-hunter' && (
            <AutoPilotHunterView
              marketplace={marketplace}
              setMarketplace={setMarketplace}
              onSaveToWatchlist={handleSaveBlueOceanGapToWatchlist}
              onSendToBlueOceanFinder={(_results) => {
                setActiveTab('relevancy-gap');
              }}
              savedKeywords={savedNiches.map(n => n.title.replace(" (Relevancy Gap)", ""))}
            />
          )}

          {/* VIEW 0.8: COMPETITOR X-RAY & PPC LAUNCH INTELLIGENCE */}
          {activeTab === 'xray-ppc' && (
            <CompetitorXRayPpcInspector
              initialKeyword={xrayKeyword}
              initialCategory={xrayCategory}
              onSendToCalculator={(price) => {
                setActiveTab('calculator');
              }}
            />
          )}

          {/* VIEW 0.95: OPPORTUNITY VALIDATION WORKFLOW */}
          {activeTab === 'validation-workflow' && (
            <OpportunityValidationWorkflowView />
          )}

          {/* VIEW 0.9: REVENUE & PPC FUNNEL FORECASTER */}
          {activeTab === 'revenue-funnel' && (
            <RevenueFunnelForecastView />
          )}
        {activeTab === 'explorer' && (
          <div className="space-y-8">
            
            {/* Bento Grid Showcase Header Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              
              {/* Bento Card 1: Main Platform Mission (Spans 2 cols) */}
              <div className="md:col-span-2 bg-neutral-900 text-white rounded-3xl border-2 border-neutral-900 p-6 sm:p-7 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.3)] flex flex-col justify-between relative overflow-hidden">
                <div className="space-y-3 relative z-10">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-neutral-950 font-black text-[10px] uppercase tracking-wider border border-amber-300">
                      Bento Niche Signal
                    </span>
                    <span className="text-xs text-neutral-300 flex items-center gap-1.5 font-bold">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      Amazon {marketplace} • Active Opportunity Index
                    </span>
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white leading-tight">
                    Low-Competition, High-Margin FBA Gaps
                  </h1>
                  <p className="text-xs sm:text-sm text-neutral-300 leading-relaxed font-normal max-w-xl">
                    Mine critical 1-star customer complaints across top-ranking products, model complete landed unit economics ($20-$60 sweet spot), and execute private label blueprints before competitors notice.
                  </p>
                </div>

                <div className="pt-4 mt-2 flex flex-wrap items-center gap-3 relative z-10">
                  <button
                    onClick={() => setIsAIScannerOpen(true)}
                    className="px-4 py-2 rounded-2xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-black text-xs uppercase tracking-wide border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] flex items-center gap-1.5 active:translate-x-0.5 active:translate-y-0.5 transition-all"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-neutral-950" />
                    <span>Run AI Gap Discovery</span>
                  </button>
                  <button
                    onClick={() => setActiveTab('auditor')}
                    className="px-4 py-2 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs border border-white/20 flex items-center gap-1.5 transition-colors"
                  >
                    <Crosshair className="w-3.5 h-3.5 text-amber-400" />
                    <span>ASIN Teardown</span>
                  </button>
                  <button
                    onClick={() => setIsProTipsOpen(true)}
                    className="px-4 py-2 rounded-2xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs border border-white/20 flex items-center gap-1.5 transition-colors"
                  >
                    <Lightbulb className="w-3.5 h-3.5 text-amber-400" />
                    <span>FBA Pro-Tips</span>
                  </button>
                </div>
              </div>

              {/* Bento Card 2: Net Margin Sweet Spot */}
              <div className="bg-indigo-100 text-indigo-950 rounded-3xl border-2 border-indigo-600 p-6 shadow-[4px_4px_0px_0px_rgba(79,70,229,1)] flex flex-col justify-between">
                <div>
                  <span className="text-[10px] uppercase font-black tracking-widest text-indigo-700 bg-indigo-200/80 px-2 py-0.5 rounded-full border border-indigo-300">
                    Net Margin Benchmark
                  </span>
                  <div className="text-4xl sm:text-5xl font-black italic tracking-tighter text-indigo-900 mt-2">
                    44.8%
                  </div>
                </div>
                <p className="text-xs text-indigo-950 font-medium mt-3 leading-relaxed">
                  Target FOB COGS &le; 22% of selling price to protect against PPC bid inflation.
                </p>
              </div>

              {/* Bento Card 3: Low Review Ceiling */}
              <div className="bg-orange-50 text-neutral-900 rounded-3xl border-2 border-orange-600 p-6 shadow-[4px_4px_0px_0px_rgba(234,88,12,1)] flex flex-col justify-between">
                <div>
                  <span className="text-[10px] uppercase font-black tracking-widest text-orange-800 bg-orange-200/80 px-2 py-0.5 rounded-full border border-orange-300">
                    Review Barrier Ceiling
                  </span>
                  <div className="text-4xl sm:text-5xl font-black italic tracking-tighter text-orange-950 mt-2">
                    145 <span className="text-sm font-bold uppercase not-italic text-orange-700">avg revs</span>
                  </div>
                </div>
                <p className="text-xs text-neutral-800 font-medium mt-3 leading-relaxed">
                  Low review moat allows high-velocity ranking within 30-45 days of launch.
                </p>
              </div>

            </div>

            {/* Filters Bar */}
            <NicheFilterBar
              filters={filters}
              setFilters={setFilters}
              totalCount={allNiches.length}
              filteredCount={filteredNiches.length}
              openAIGapScanner={() => setIsAIScannerOpen(true)}
            />

            {/* Opportunities Bento Grid */}
            {filteredNiches.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredNiches.map((niche, index) => (
                  <NicheCard
                    key={niche.id}
                    niche={niche}
                    index={index}
                    onSelect={(n) => setSelectedNiche(n)}
                    onToggleBookmark={handleToggleBookmark}
                    isBookmarked={savedIds.includes(niche.id)}
                    onOpenCalculator={(n, e) => {
                      e.stopPropagation();
                      setSelectedNiche(n);
                    }}
                    onInspectXRay={(n, e) => {
                      e.stopPropagation();
                      setXrayKeyword(n.title.replace(/\s*\(.*?\)\s*/g, ''));
                      setXrayCategory(n.category);
                      setActiveTab('xray-ppc');
                    }}
                    onOpenEvidenceLedger={(n, e) => {
                      e.stopPropagation();
                      setEvidenceLedgerItem(n);
                      setIsEvidenceLedgerOpen(true);
                    }}
                    isSelectedForCompare={comparedNicheIds.includes(niche.id)}
                    onToggleCompare={handleToggleCompare}
                  />
                ))}
              </div>
            ) : (
              <div className="py-16 text-center bg-white border-2 border-neutral-900 rounded-3xl p-8 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-neutral-100 border-2 border-neutral-900 text-neutral-900 mx-auto flex items-center justify-center font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                  <Search className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-black text-neutral-900">No matching niche gaps found</h3>
                <p className="text-xs text-neutral-600 max-w-sm mx-auto font-medium">
                  Try adjusting the filter sliders or run a custom AI scan for your specific product keyword.
                </p>
                <button
                  onClick={() => setIsAIScannerOpen(true)}
                  className="px-5 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-neutral-950 text-xs font-black uppercase tracking-tight border-2 border-neutral-900 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] transition-all inline-flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-neutral-950" />
                  <span>Run AI Niche Discovery</span>
                </button>
              </div>
            )}

          </div>
        )}

        {/* VIEW 2: ASIN REVERSE AUDITOR */}
        {activeTab === 'auditor' && <ASINReverseAuditor />}

        {/* VIEW 3: FBA PROFIT SIMULATOR */}
        {activeTab === 'calculator' && <FBAStandaloneCalculator />}

        {/* VIEW 4: SAVED WATCHLIST */}
        {activeTab === 'watchlist' && (
          <WatchlistView
            savedNiches={savedNiches}
            onSelectNiche={(n) => setSelectedNiche(n)}
            onRemoveBookmark={handleToggleBookmark}
            onUpdateNotes={handleUpdateNotes}
            openExplorer={() => setActiveTab('explorer')}
            onInspectXRay={(n) => {
              setXrayKeyword(n.title.replace(/\s*\(.*?\)\s*/g, ''));
              setXrayCategory(n.category);
              setActiveTab('xray-ppc');
            }}
            onOpenEvidenceLedger={(n) => {
              setEvidenceLedgerItem(n);
              setIsEvidenceLedgerOpen(true);
            }}
            onImportWorkspace={handleImportWorkspace}
          />
        )}

        {/* VIEW 5: SETTINGS & WEBHOOKS */}
        {activeTab === 'settings' && (
          <SettingsView
            onBackToDiscovery={() => setActiveTab('relevancy-gap')}
            onOpenListingOptimizer={(params) => {
              setListingOptimizerParams(params);
              setIsListingOptimizerOpen(true);
            }}
            onOpenReviewMiner={(params) => {
              setReviewMinerParams(params);
              setIsReviewMinerOpen(true);
            }}
            onOpenAlibabaRfq={(params) => {
              setAlibabaRfqParams(params);
              setIsAlibabaRfqOpen(true);
            }}
            onOpenCsvImporter={() => setIsCsvImporterOpen(true)}
          />
        )}

        {/* VIEW 6: DURABLE MONITORING & ALERTS */}
        {activeTab === 'monitoring-alerts' && (
          <DurableMonitoringView
            onOpenExplorer={() => setActiveTab('relevancy-gap')}
          />
        )}
        </React.Suspense>

      </main>

      {/* Floating Compare Drawer Bar when items are selected */}
      {comparedNicheIds.length > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40 bg-neutral-900 text-white px-6 py-3.5 rounded-full shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] border-2 border-neutral-900 flex items-center gap-4 animate-in slide-in-from-bottom-5">
          <div className="flex items-center gap-2 text-xs font-black uppercase tracking-tight">
            <Scale className="w-4 h-4 text-amber-400" />
            <span>{comparedNicheIds.length} Niches in Compare Basket</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              id="open-compare-modal-btn"
              onClick={() => setIsCompareModalOpen(true)}
              className="px-4 py-1.5 bg-amber-400 hover:bg-amber-300 text-neutral-950 text-xs font-black uppercase tracking-tight rounded-full border border-neutral-900 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
            >
              Compare Matrix &rarr;
            </button>
            <button
              onClick={() => setComparedNicheIds([])}
              className="text-xs text-neutral-400 hover:text-white font-bold uppercase text-[10px]"
            >
              Clear
            </button>
          </div>
        </div>
      )}

      {/* Detail Modal */}
      {selectedNiche && (
        <NicheDetailModal
          niche={selectedNiche}
          onClose={() => setSelectedNiche(null)}
          onToggleBookmark={handleToggleBookmark}
          isBookmarked={savedIds.includes(selectedNiche.id)}
          onOpenListingOptimizer={(params) => {
            setListingOptimizerParams(params);
            setIsListingOptimizerOpen(true);
          }}
          onOpenReviewMiner={(params) => {
            setReviewMinerParams(params);
            setIsReviewMinerOpen(true);
          }}
          onOpenAlibabaRfq={(params) => {
            setAlibabaRfqParams(params);
            setIsAlibabaRfqOpen(true);
          }}
        />
      )}

      <React.Suspense fallback={null}>
        {/* AI Gap Scanner Modal */}
        {isAIScannerOpen && (
          <AIGapScannerModal
            isOpen={isAIScannerOpen}
            onClose={() => setIsAIScannerOpen(false)}
            onNichesDiscovered={handleNichesDiscovered}
          />
        )}

        {/* Niche Comparison Matrix Modal */}
        {isCompareModalOpen && (
          <NicheComparisonModal
            niches={comparedNiches}
            onClose={() => setIsCompareModalOpen(false)}
            onSelectNiche={(n) => {
              setIsCompareModalOpen(false);
              setSelectedNiche(n);
            }}
            onRemoveFromCompare={handleToggleCompare}
          />
        )}

        {/* AI Listing Optimizer & 249-Byte Search Term Sanitizer Modal */}
        {isListingOptimizerOpen && (
          <ListingOptimizerModal
            isOpen={isListingOptimizerOpen}
            onClose={() => setIsListingOptimizerOpen(false)}
            initialParams={listingOptimizerParams}
          />
        )}

        {/* Review Defect & Flaw Miner Modal */}
        {isReviewMinerOpen && (
          <ReviewDefectMinerModal
            isOpen={isReviewMinerOpen}
            onClose={() => setIsReviewMinerOpen(false)}
            initialParams={reviewMinerParams}
          />
        )}

        {/* Alibaba RFQ & Landed Freight Matrix Modal */}
        {isAlibabaRfqOpen && (
          <AlibabaRfqModal
            isOpen={isAlibabaRfqOpen}
            onClose={() => setIsAlibabaRfqOpen(false)}
            initialParams={alibabaRfqParams}
          />
        )}

        {/* CSV Importer Modal */}
        {isCsvImporterOpen && (
          <CsvDataImporterModal
            isOpen={isCsvImporterOpen}
            onClose={() => setIsCsvImporterOpen(false)}
            onImportComplete={(imported) => {
              setImportedGaps(imported);
              setActiveTab('relevancy-gap');
            }}
          />
        )}
      </React.Suspense>

      {/* Pro-Tips Playbook Drawer */}
      <ProTipsDrawer
        isOpen={isProTipsOpen}
        onClose={() => setIsProTipsOpen(false)}
      />

      {/* Global Evidence Ledger Modal */}
      {evidenceLedgerItem && (
        <EvidenceLedgerModal
          item={evidenceLedgerItem}
          isOpen={isEvidenceLedgerOpen}
          onClose={() => {
            setIsEvidenceLedgerOpen(false);
            setEvidenceLedgerItem(null);
          }}
        />
      )}

      {/* Footer */}
      <footer className="border-t-2 border-neutral-900 bg-white py-8 mt-16 pb-24 md:pb-8">
        <div className="max-w-7xl mx-auto px-4 text-center text-xs text-neutral-600 space-y-1 font-medium">
          <p className="font-black text-neutral-900 text-sm">
            AmazonGapFinder • Bento Grid Amazon FBA Intelligence
          </p>
          <p className="text-[11px] text-neutral-500">
            Engineered for high-margin Private Label product researchers. Powered by Gemini AI.
          </p>
        </div>
      </footer>

      {/* Mobile Sticky Bottom Navigation */}
      <MobileBottomNavbar
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        watchlistCount={savedIds.length}
        openAIGapScanner={() => setIsAIScannerOpen(true)}
      />

    </div>
  );
}
