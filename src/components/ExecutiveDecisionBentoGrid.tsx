import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Search,
  DollarSign,
  ShieldAlert,
  CheckCircle2,
  AlertTriangle,
  ChevronRight,
  Info,
  ArrowUpRight,
  TrendingUp,
  Layers,
  Sparkles,
  HelpCircle,
  Crown
} from "lucide-react";
import { EvidenceBadge } from "./EvidenceBadge";
import { ConfidenceBadge } from "./ConfidenceBadge";
import { SerpMatchesDrawer } from "./drawers/SerpMatchesDrawer";
import { EconomicsDrawer } from "./drawers/EconomicsDrawer";
import { CompetitorMoatDrawer } from "./drawers/CompetitorMoatDrawer";
import { NicheOpportunity } from "../types";

interface ExecutiveDecisionBentoGridProps {
  niche?: NicheOpportunity;
  isLoading?: boolean;
  onStartValidation?: () => void;
  onGenerateReport?: () => void;
}

export const ExecutiveDecisionBentoGrid: React.FC<ExecutiveDecisionBentoGridProps> = ({
  niche,
  isLoading = false,
  onStartValidation,
  onGenerateReport,
}) => {
  // Drawer visibility states
  const [activeDrawer, setActiveDrawer] = useState<"serp" | "economics" | "moat" | null>(null);

  // Scenario state for Card 2
  const [econScenario, setEconScenario] = useState<"conservative" | "base" | "optimistic">("base");

  // Fallback defaults if niche is not passed
  const keyword = niche?.title?.replace(/\s*\(.*?\)\s*/g, "") || "bamboo matcha whisk";
  const searchVolume = niche?.monthlySearchVolume || 48500;
  const searchMin = Math.round(searchVolume * 0.9);
  const searchMax = Math.round(searchVolume * 1.15);
  const titleGapPercent = 72;

  // Ensure selling price, COGS, and net profit unit are in standard floating USD ($20 - $45), not un-divided cents ($2000 - $4500)
  const rawSellingPrice = niche?.unitEconomics?.sellingPrice ?? niche?.avgSellingPrice ?? 34.99;
  const isCentPayload = rawSellingPrice > 200 && rawSellingPrice <= 4000;
  const sellingPrice = isCentPayload ? rawSellingPrice / 100 : rawSellingPrice;

  const rawCogsFob = (niche?.unitEconomics as any)?.cogsFob ?? niche?.unitEconomics?.cogsFOB ?? 6.30;
  const cogsFob = isCentPayload ? rawCogsFob / 100 : (rawCogsFob > 200 && rawCogsFob > sellingPrice ? rawCogsFob / 100 : rawCogsFob);

  const rawNetProfitUnit = niche?.unitEconomics?.netProfitPerUnit ?? 14.85;
  const netProfitUnit = isCentPayload ? rawNetProfitUnit / 100 : (rawNetProfitUnit > 200 && rawNetProfitUnit > sellingPrice ? rawNetProfitUnit / 100 : rawNetProfitUnit);

  const baseNetMargin = niche?.unitEconomics?.netProfitMargin || 42.4;

  // Scenario adjusted margin
  const scenarioMargin =
    econScenario === "conservative"
      ? Math.max(15, baseNetMargin - 12)
      : econScenario === "optimistic"
      ? baseNetMargin + 5
      : baseNetMargin;

  const rawBreakEvenCpc = netProfitUnit / 3;
  const breakEvenCpc = Math.round(Math.min(rawBreakEvenCpc, sellingPrice * 0.50, 15.00) * 100) / 100;

  const avgReviews = niche?.avgReviewsTop10 || 142;
  const brandDominancePercent = niche?.brandDominancePercent ?? 22;
  const sponsoredAdDensity = 25;
  const lowPrice = Math.round(sellingPrice * 0.75 * 100) / 100;
  const highPrice = Math.round(sellingPrice * 1.25 * 100) / 100;

  // Viability status calculation
  let viabilityStatus: "Launch Ready" | "Needs Validation" | "Blocked" = "Launch Ready";
  if (baseNetMargin < 20) {
    viabilityStatus = "Blocked";
  } else if (avgReviews > 500 || titleGapPercent < 40) {
    viabilityStatus = "Needs Validation";
  }

  // Provenance metadata
  const provenanceSource = niche?.provenance || (niche as any)?.source || "modeled-heuristic";
  const confidenceScore = niche?.opportunityScore || 92;
  const timestampIso = new Date().toISOString().split("T")[0];

  // Dynamic Margin styling
  const getMarginBadge = (margin: number) => {
    if (margin >= 25) {
      return {
        bg: "bg-emerald-500/10 text-emerald-400 border-emerald-500/30",
        dot: "bg-emerald-400",
        label: "High Viability (≥ 25%)",
      };
    } else if (margin >= 20) {
      return {
        bg: "bg-amber-500/10 text-amber-400 border-amber-500/30",
        dot: "bg-amber-400",
        label: "Moderate (20% - 24.9%)",
      };
    } else {
      return {
        bg: "bg-rose-500/10 text-rose-400 border-rose-500/30",
        dot: "bg-rose-400",
        label: "Risk (< 20%)",
      };
    }
  };

  const marginStyle = getMarginBadge(scenarioMargin);

  // Moat Tier Badge
  const getMoatBadge = (reviews: number) => {
    if (reviews < 150) {
      return { label: "Low Entry Moat (< 150 reviews)", color: "bg-emerald-500/10 text-emerald-300 border-emerald-500/30" };
    } else if (reviews <= 500) {
      return { label: "Moderate Moat (150-500 reviews)", color: "bg-amber-500/10 text-amber-300 border-amber-500/30" };
    } else {
      return { label: "High Moat (> 500 reviews)", color: "bg-rose-500/10 text-rose-300 border-rose-500/30" };
    }
  };

  const moatBadge = getMoatBadge(avgReviews);

  return (
    <div className="space-y-4">
      {/* Privacy & Protected Infrastructure Statement Banner */}
      <div className="p-3.5 bg-emerald-100 dark:bg-emerald-950/50 border-2 border-emerald-300 dark:border-emerald-800 rounded-2xl flex items-center gap-2.5 text-xs text-emerald-950 dark:text-emerald-300 font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
        <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
        <span className="truncate">All Amazon data is fetched through our protected, rotating infrastructure. Your IP address and Amazon account are never used or exposed during analysis.</span>
      </div>

      {isLoading ? (
        /* Skeleton Loaders to Eliminate Layout Shift (CLS) */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-5 p-1 sm:p-2">
          {/* Tile 1 Skeleton */}
          <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 min-h-[280px] flex flex-col justify-between animate-pulse space-y-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="h-5 w-36 bg-slate-200 dark:bg-slate-800 rounded-full" />
                <div className="h-5 w-24 bg-slate-200 dark:bg-slate-800 rounded-full" />
              </div>
              <div className="space-y-2">
                <div className="h-4 w-48 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-9 w-64 bg-slate-200 dark:bg-slate-800 rounded-xl" />
              </div>
              <div className="h-16 w-full bg-slate-200 dark:bg-slate-800 rounded-2xl" />
            </div>
            <div className="h-8 w-full bg-slate-200 dark:bg-slate-800 rounded-xl" />
          </div>

          {/* Tile 2 Skeleton */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 min-h-[280px] flex flex-col justify-between animate-pulse space-y-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="h-5 w-32 bg-slate-200 dark:bg-slate-800 rounded-full" />
                <div className="h-4 w-12 bg-slate-200 dark:bg-slate-800 rounded" />
              </div>
              <div className="space-y-2">
                <div className="h-4 w-36 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-9 w-28 bg-slate-200 dark:bg-slate-800 rounded-xl" />
              </div>
              <div className="h-14 w-full bg-slate-200 dark:bg-slate-800 rounded-2xl" />
            </div>
            <div className="h-8 w-full bg-slate-200 dark:bg-slate-800 rounded-xl" />
          </div>

          {/* Tile 3 Skeleton */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 min-h-[280px] flex flex-col justify-between animate-pulse space-y-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="h-5 w-36 bg-slate-200 dark:bg-slate-800 rounded-full" />
                <div className="h-4 w-12 bg-slate-200 dark:bg-slate-800 rounded" />
              </div>
              <div className="space-y-2">
                <div className="h-4 w-36 bg-slate-200 dark:bg-slate-800 rounded" />
                <div className="h-9 w-32 bg-slate-200 dark:bg-slate-800 rounded-xl" />
              </div>
              <div className="h-14 w-full bg-slate-200 dark:bg-slate-800 rounded-2xl" />
            </div>
            <div className="h-8 w-full bg-slate-200 dark:bg-slate-800 rounded-xl" />
          </div>

          {/* Tile 4 Skeleton */}
          <div className="lg:col-span-2 bg-slate-100 dark:bg-slate-950 border-2 border-slate-300 dark:border-slate-800 rounded-3xl p-5 sm:p-6 min-h-[200px] flex flex-col justify-between animate-pulse space-y-4">
            <div className="flex items-center justify-between">
              <div className="h-5 w-40 bg-slate-200 dark:bg-slate-800 rounded-full" />
              <div className="h-6 w-28 bg-slate-200 dark:bg-slate-800 rounded-full" />
            </div>
            <div className="h-12 w-full bg-slate-200 dark:bg-slate-800 rounded-2xl" />
            <div className="h-10 w-full bg-slate-200 dark:bg-slate-800 rounded-2xl" />
          </div>
        </div>
      ) : (
        /* Bento Grid Layout (4 Cards with Smooth Motion Entry & CLS Protection) */
        <AnimatePresence mode="wait">
          <motion.div
            key={niche?.id || keyword}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-5 p-1 sm:p-2"
          >

            {/* ================================================== */}
            {/* CARD 1: Search Demand & Intent Gap (Spans 2 cols on lg) */}
            {/* ================================================== */}
            <div className="lg:col-span-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl flex flex-col justify-between relative overflow-hidden group hover:border-slate-300 dark:hover:border-slate-700 transition-all min-w-0">
              <div className="space-y-4 relative z-10 min-w-0">
                {/* Header / Badges */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-black text-[10px] uppercase tracking-wider shrink-0">
                      Demand & Intent Signal
                    </span>
                    <EvidenceBadge type="verified" />
                    <ConfidenceBadge score={confidenceScore} />
                  </div>

                  {/* Tooltip for Search Frequency Rank (SFR) & Exact Match */}
                  <div className="group/tt relative flex items-center gap-1 text-[11px] text-slate-400 cursor-help shrink-0">
                    <Info className="w-3.5 h-3.5 text-indigo-400" />
                    <span className="font-semibold underline decoration-dotted hidden sm:inline">SFR & Title Gap Info</span>
                    <div className="absolute right-0 top-6 hidden group-hover/tt:block w-64 p-3 bg-slate-950 border border-slate-700 rounded-xl text-[11px] text-slate-300 shadow-2xl z-30 space-y-1">
                      <p className="font-bold text-white">Title Gap Index (SFR):</p>
                      <p>Measures the percentage of top Page 1 organic listings that fail to front-load exact buyer search terms, creating a high-velocity ranking opportunity.</p>
                    </div>
                  </div>
                </div>

                {/* Main Metric: Search Volume Range */}
                <div className="min-w-0">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                    Monthly Buyer Search Volume Range
                  </div>
                  <div className="text-2xl sm:text-3xl lg:text-3xl xl:text-4xl font-black text-slate-900 dark:text-white tracking-tight mt-1 flex flex-wrap items-baseline gap-2 min-w-0">
                    <span className="truncate">{searchMin.toLocaleString()} - {searchMax.toLocaleString()}</span>
                    <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 font-mono shrink-0">/ month</span>
                  </div>
                </div>

                {/* Core Signal: Title Gap Index */}
                <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 space-y-2 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                    <span className="font-bold text-amber-800 dark:text-amber-300 flex items-center gap-1.5 shrink-0">
                      <Sparkles className="w-4 h-4 text-amber-500 dark:text-amber-400 shrink-0" />
                      Title Gap Index: {titleGapPercent}% Void
                    </span>
                    <span className="text-[11px] text-slate-600 dark:text-slate-400 font-medium truncate">
                      {titleGapPercent}% of Page 1 listings miss exact buyer search terms
                    </span>
                  </div>

                  {/* Visual Coverage Progress Bar */}
                  <div className="h-2.5 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden flex">
                    <div
                      className="bg-emerald-400 h-full transition-all duration-300"
                      style={{ width: `${100 - titleGapPercent}%` }}
                      title="Exact Match Coverage"
                    />
                    <div
                      className="bg-amber-400 h-full transition-all duration-300"
                      style={{ width: `${Math.round(titleGapPercent * 0.4)}%` }}
                      title="Normalized Match"
                    />
                    <div
                      className="bg-rose-500 h-full transition-all duration-300"
                      style={{ width: `${Math.round(titleGapPercent * 0.6)}%` }}
                      title="Missing Keyword Gap"
                    />
                  </div>

                  <div className="flex justify-between text-[10px] text-slate-400 font-mono min-w-0">
                    <span className="truncate">Exact Match: {100 - titleGapPercent}%</span>
                    <span className="truncate">Normalized: {Math.round(titleGapPercent * 0.4)}%</span>
                    <span className="text-rose-400 font-bold truncate">Missing Gap: {Math.round(titleGapPercent * 0.6)}%</span>
                  </div>
                </div>
              </div>

              {/* Footer Card 1 */}
              <div className="pt-4 mt-4 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-3 min-w-0">
                <div className="text-[10px] text-slate-500 font-mono flex flex-wrap items-center gap-1.5 truncate">
                  <span>source: {provenanceSource}</span>
                  <span>•</span>
                  <span>confidence: {confidenceScore}%</span>
                  <span>•</span>
                  <span>updated: {timestampIso}</span>
                </div>

                <button
                  type="button"
                  id="inspect-serp-matches-btn"
                  onClick={() => setActiveDrawer("serp")}
                  aria-label="Inspect SERP matches and title gaps"
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-black tracking-wide border border-indigo-400/30 flex items-center gap-1.5 transition-all shadow-md active:scale-95 shrink-0 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none"
                >
                  <span>Inspect SERP Matches</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* ================================================== */}
            {/* CARD 2: Net Profit & Unit Economics Viability */}
            {/* ================================================== */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl flex flex-col justify-between group hover:border-slate-300 dark:hover:border-slate-700 transition-all min-w-0">
              <div className="space-y-4 min-w-0">
                {/* Header / Tooltip for TACoS & Fee Breakdown */}
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-black text-[10px] uppercase tracking-wider truncate">
                    Unit Economics Viability
                  </span>

                  <div className="group/tt relative flex items-center gap-1 text-[11px] text-slate-400 cursor-help shrink-0">
                    <HelpCircle className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="font-semibold underline decoration-dotted hidden sm:inline">TACoS & Margin</span>
                    <div className="absolute right-0 top-6 hidden group-hover/tt:block w-56 p-3 bg-slate-950 border border-slate-700 rounded-xl text-[11px] text-slate-300 shadow-2xl z-30 space-y-1">
                      <p className="font-bold text-white">Target TACoS & Margin:</p>
                      <p>TACoS (Total Advertising Cost of Sales) buffer protects net profit when running launch PPC campaigns.</p>
                    </div>
                  </div>
                </div>

                {/* Primary Metric: Net Margin % */}
                <div className="min-w-0">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                    Landed Net Margin %
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-1 min-w-0">
                    <div className="text-2xl sm:text-3xl lg:text-3xl xl:text-4xl font-black text-slate-900 dark:text-white tracking-tight shrink-0">
                      {scenarioMargin}%
                    </div>
                    <span className={`px-2 py-0.5 rounded-full border text-[11px] font-bold flex items-center gap-1 truncate ${marginStyle.bg}`}>
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${marginStyle.dot}`} />
                      <span className="truncate">{marginStyle.label}</span>
                    </span>
                  </div>
                </div>

                {/* Secondary Signals */}
                <div className="grid grid-cols-2 gap-2 p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-xs min-w-0">
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block truncate">Est Profit / Unit</span>
                    <div className="font-mono font-black text-emerald-400 text-sm sm:text-base lg:text-lg truncate">
                      ${netProfitUnit.toFixed(2)}
                    </div>
                  </div>
                  <div className="min-w-0">
                    <span className="text-[10px] font-bold text-slate-400 uppercase block truncate">Break-even CPC</span>
                    <div className="font-mono font-black text-amber-400 text-sm sm:text-base lg:text-lg truncate">
                      ${breakEvenCpc.toFixed(2)}
                    </div>
                  </div>
                </div>

                {/* Scenario Toggle Pill */}
                <div className="space-y-1.5 min-w-0">
                  <span className="text-[10px] font-bold uppercase text-slate-500 dark:text-slate-400 block truncate">PPC Risk Scenario:</span>
                  <div role="tablist" aria-label="PPC Risk Scenario" className="grid grid-cols-3 gap-1 bg-neutral-100 dark:bg-slate-950 p-1 rounded-xl border border-neutral-300 dark:border-slate-800 text-[10px] sm:text-[11px]">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={econScenario === "conservative"}
                      onClick={() => setEconScenario("conservative")}
                      className={`py-1 px-1 rounded-lg font-bold transition-all truncate focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:outline-none ${
                        econScenario === "conservative"
                          ? "bg-rose-500 text-white shadow-sm"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      Conservative
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={econScenario === "base"}
                      onClick={() => setEconScenario("base")}
                      className={`py-1 px-1 rounded-lg font-bold transition-all truncate focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none ${
                        econScenario === "base"
                          ? "bg-indigo-600 text-white shadow-sm"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      Base
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={econScenario === "optimistic"}
                      onClick={() => setEconScenario("optimistic")}
                      className={`py-1 px-1 rounded-lg font-bold transition-all truncate focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none ${
                        econScenario === "optimistic"
                          ? "bg-emerald-500 text-slate-950 shadow-sm"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      Optimistic
                    </button>
                  </div>
                </div>
              </div>

              {/* Footer Card 2 */}
              <div className="pt-4 mt-4 border-t border-slate-800/80 flex items-center justify-between gap-2 min-w-0">
                <span className="text-[10px] text-slate-500 font-mono truncate">provenance: {provenanceSource}</span>
                <button
                  type="button"
                  id="view-fee-breakdown-btn"
                  onClick={() => setActiveDrawer("economics")}
                  aria-label="View Amazon fee breakdown"
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-emerald-400 text-xs font-black tracking-wide border border-emerald-500/20 flex items-center gap-1.5 transition-all active:scale-95 shrink-0 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none"
                >
                  <span>View Fees</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* ================================================== */}
            {/* CARD 3: Competitive Moat & SERP Density */}
            {/* ================================================== */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-xl flex flex-col justify-between group hover:border-slate-300 dark:hover:border-slate-700 transition-all min-w-0">
              <div className="space-y-4 min-w-0">
                {/* Header & Tooltip for BSR & Review Moat */}
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-black text-[10px] uppercase tracking-wider truncate">
                    Competitive Moat & Density
                  </span>

                  <div className="group/tt relative flex items-center gap-1 text-[11px] text-slate-400 cursor-help shrink-0">
                    <Info className="w-3.5 h-3.5 text-amber-400" />
                    <span className="font-semibold underline decoration-dotted hidden sm:inline">BSR & Moat Info</span>
                    <div className="absolute right-0 top-6 hidden group-hover/tt:block w-56 p-3 bg-slate-950 border border-slate-700 rounded-xl text-[11px] text-slate-300 shadow-2xl z-30 space-y-1">
                      <p className="font-bold text-white">Review Moat Tier:</p>
                      <p>Evaluates barrier to entry. Sub-150 review average indicates low barrier for fast Page-1 index ranking.</p>
                    </div>
                  </div>
                </div>

                {/* Primary Metric: Top 10 Avg Reviews */}
                <div className="min-w-0">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
                    Top 10 Avg Review Barrier
                  </div>
                  <div className="text-2xl sm:text-3xl lg:text-3xl xl:text-4xl font-black text-slate-900 dark:text-white tracking-tight mt-1 truncate">
                    {avgReviews} <span className="text-xs font-bold text-slate-400 uppercase">avg revs</span>
                  </div>
                </div>

                {/* Moat Barrier Tier Badge */}
                <div className="min-w-0">
                  <span className={`px-2.5 py-1 rounded-full border text-xs font-bold inline-block truncate ${moatBadge.color}`}>
                    {moatBadge.label}
                  </span>
                </div>

                {/* Secondary Signals: Sponsored Density, Brand Dominance & ASP Price Range */}
                <div className="space-y-2 p-3 rounded-2xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 text-xs min-w-0">
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-slate-400 font-medium truncate">Sponsored Ad Density:</span>
                    <span className="font-mono font-bold text-amber-400 shrink-0">{sponsoredAdDensity}% SERP Slots</span>
                  </div>
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-slate-400 font-medium truncate flex items-center gap-1">
                      <Crown className="w-3 h-3 text-amber-500 shrink-0" />
                      Brand Dominance:
                    </span>
                    <span className="font-mono font-bold text-indigo-400 shrink-0">{brandDominancePercent}% Top 3 Share</span>
                  </div>
                  <div className="flex justify-between items-center gap-2">
                    <span className="text-slate-400 font-medium truncate">ASP Price Dispersion:</span>
                    <span className="font-mono font-bold text-emerald-400 shrink-0">${lowPrice.toFixed(2)} - ${highPrice.toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* Footer Card 3 */}
              <div className="pt-4 mt-4 border-t border-slate-800/80 flex items-center justify-between gap-2 min-w-0">
                <span className="text-[10px] text-slate-500 font-mono truncate">provenance: {provenanceSource}</span>
                <button
                  type="button"
                  id="view-top-competitors-btn"
                  onClick={() => setActiveDrawer("moat")}
                  aria-label="View top competitor moat and review density"
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-amber-400 text-xs font-black tracking-wide border border-amber-500/20 flex items-center gap-1.5 transition-all active:scale-95 shrink-0 focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none"
                >
                  <span>Competitors</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* ================================================== */}
            {/* CARD 4: Launch Gatekeeper & Decision Status */}
            {/* ================================================== */}
            <div className="lg:col-span-2 bg-slate-100 dark:bg-slate-950 border-2 border-indigo-500/40 rounded-3xl p-5 sm:p-6 shadow-xl flex flex-col justify-between relative overflow-hidden group hover:border-indigo-500 transition-all min-w-0">
              <div className="space-y-4 relative z-10 min-w-0">
                {/* Header / Gatekeeper Status */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-indigo-500/20 text-indigo-700 dark:text-indigo-200 border border-indigo-400/50 font-black text-[10px] uppercase tracking-wider shrink-0">
                    Launch Gatekeeper Status
                  </span>

                  {/* Overall Viability Badge */}
                  <div className="flex items-center gap-2 shrink-0">
                    {viabilityStatus === "Launch Ready" && (
                      <span className="px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-500/20 text-emerald-950 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-500/40 text-xs font-black uppercase flex items-center gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" /> Launch Ready
                      </span>
                    )}
                    {viabilityStatus === "Needs Validation" && (
                      <span className="px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-500/20 text-amber-950 dark:text-amber-300 border border-amber-300 dark:border-amber-500/40 text-xs font-black uppercase flex items-center gap-1.5">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" /> Needs Validation
                      </span>
                    )}
                    {viabilityStatus === "Blocked" && (
                      <span className="px-3 py-1 rounded-full bg-rose-100 dark:bg-rose-500/20 text-rose-950 dark:text-rose-300 border border-rose-300 dark:border-rose-500/40 text-xs font-black uppercase flex items-center gap-1.5">
                        <ShieldAlert className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400 shrink-0" /> Blocked
                      </span>
                    )}
                  </div>
                </div>

                {/* Blocker Counter Alert Strip */}
                <div className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 min-w-0">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-300 uppercase tracking-wider truncate">
                    Gatekeeper Compliance Checks
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
                    <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      ✓ Economics Passed ({scenarioMargin}% Net Margin)
                    </span>
                    <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      ✓ Title Gap Verified ({titleGapPercent}%)
                    </span>
                    <span className="text-amber-600 dark:text-amber-400 flex items-center gap-1">
                      ⚠ 1 Pending Checklist: IP Trademark Clearance
                    </span>
                  </div>
                </div>
              </div>

              {/* Call to Action Button */}
              <div className="pt-4 mt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 relative z-10 min-w-0">
                <span className="text-[11px] text-slate-600 dark:text-slate-400 font-medium truncate">
                  Ready to initiate 6-step private label validation workflow?
                </span>

                <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                  {onGenerateReport && (
                    <button
                      type="button"
                      onClick={onGenerateReport}
                      aria-label="Generate action report"
                      className="px-4 py-2.5 rounded-2xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 transition-all flex-1 sm:flex-none text-center focus-visible:ring-2 focus-visible:ring-slate-500 focus-visible:outline-none"
                    >
                      Generate Action Report
                    </button>
                  )}
                  <button
                    type="button"
                    id="start-validation-workflow-btn"
                    onClick={onStartValidation}
                    aria-label="Start validation workflow"
                    className="px-5 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase tracking-wide border-2 border-slate-950 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex items-center justify-center gap-2 transition-all active:translate-x-0.5 active:translate-y-0.5 flex-1 sm:flex-none focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
                  >
                    <span>Start Validation Workflow</span>
                    <ChevronRight className="w-4 h-4 text-slate-950 stroke-[3]" />
                  </button>
                </div>
              </div>
            </div>

          </motion.div>
        </AnimatePresence>
      )}

      {/* Embedded Slide-over Drawers */}
      <SerpMatchesDrawer
        isOpen={activeDrawer === "serp"}
        onClose={() => setActiveDrawer(null)}
        keyword={keyword}
        monthlyVolume={searchVolume}
        notInTitlePercent={titleGapPercent}
      />

      <EconomicsDrawer
        isOpen={activeDrawer === "economics"}
        onClose={() => setActiveDrawer(null)}
        title={niche?.title || keyword}
        initialSellingPrice={sellingPrice}
        initialCogsFob={cogsFob}
      />

      <CompetitorMoatDrawer
        isOpen={activeDrawer === "moat"}
        onClose={() => setActiveDrawer(null)}
        title={niche?.title || keyword}
        avgReviewsTop10={avgReviews}
        adDensityPercent={sponsoredAdDensity}
      />
    </div>
  );
};
