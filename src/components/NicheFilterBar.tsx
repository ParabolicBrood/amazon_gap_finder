import React from "react";
import { Filter, SlidersHorizontal, RotateCcw, TrendingUp, Sparkles, Zap } from "lucide-react";
import { FilterState } from "../types";

interface NicheFilterBarProps {
  filters: FilterState;
  setFilters: React.Dispatch<React.SetStateAction<FilterState>>;
  totalCount: number;
  filteredCount: number;
  openAIGapScanner: () => void;
}

const CATEGORIES = [
  "All Categories",
  "Home & Kitchen",
  "Sports & Outdoors",
  "Office Products",
  "Kitchen & Dining",
  "Beauty & Personal Care",
  "Musical Instruments",
  "Tools & Home Improvement",
  "Baby Products",
  "Patio, Lawn & Garden",
];

const GAP_TYPES = [
  "All Gaps",
  "Feature Gap",
  "Audience Gap",
  "Price Gap",
  "Listing Quality Gap",
];

const COMPETITION_LEVELS = [
  "All Levels",
  "Very Low",
  "Low",
  "Moderate",
];

export const NicheFilterBar: React.FC<NicheFilterBarProps> = ({
  filters,
  setFilters,
  totalCount,
  filteredCount,
  openAIGapScanner,
}) => {
  const resetFilters = () => {
    setFilters({
      category: "All Categories",
      gapType: "All Gaps",
      competitionLevel: "All Levels",
      minMargin: 0,
      minSearchVolume: 0,
      minPrice: 0,
      maxPrice: 150,
      maxReviews: 1000,
      minEstRevenue: 0,
      launchDifficultyTier: "All Tiers",
      searchQuery: "",
      sortBy: "score",
      quickWinsOnly: false,
    });
  };

  const isFiltered = 
    filters.category !== "All Categories" ||
    filters.gapType !== "All Gaps" ||
    filters.competitionLevel !== "All Levels" ||
    filters.minMargin > 0 ||
    filters.minSearchVolume > 0 ||
    filters.maxReviews < 1000 ||
    Boolean(filters.quickWinsOnly) ||
    (filters.minEstRevenue && filters.minEstRevenue > 0) ||
    (filters.launchDifficultyTier && filters.launchDifficultyTier !== "All Tiers") ||
    filters.sortBy !== "score" ||
    filters.searchQuery !== "";

  return (
    <div className="bg-white dark:bg-slate-900 rounded-3xl border-2 border-neutral-900 dark:border-slate-800 p-5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none mb-8 space-y-4">
      {/* Quick Wins Beginner Shortcut Toggle Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b-2 border-neutral-900/10 dark:border-slate-800">
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="text-[10px] font-black text-neutral-500 dark:text-slate-400 uppercase tracking-widest flex items-center gap-1">
            <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-400" /> Beginner Shortcut:
          </span>
          <button
            id="filter-quick-wins-toggle"
            onClick={() => setFilters(prev => ({ ...prev, quickWinsOnly: !prev.quickWinsOnly }))}
            aria-pressed={Boolean(filters.quickWinsOnly)}
            className={`px-4 py-2 rounded-2xl text-xs font-black uppercase tracking-tight transition-all flex items-center gap-2 border-2 focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none ${
              filters.quickWinsOnly
                ? "bg-amber-400 text-neutral-950 border-neutral-900 dark:border-slate-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none scale-[1.02]"
                : "bg-amber-50 dark:bg-amber-950/40 hover:bg-amber-100 dark:hover:bg-amber-900/60 text-amber-950 dark:text-amber-300 border-amber-300 dark:border-amber-800 shadow-[1px_1px_0px_0px_rgba(0,0,0,0.3)] dark:shadow-none"
            }`}
          >
            <Zap className={`w-3.5 h-3.5 ${filters.quickWinsOnly ? "fill-neutral-950" : "text-amber-600 dark:text-amber-400"}`} />
            <span>⚡ Quick Wins (&lt;100 Reviews &amp; &gt;40% Margin)</span>
            {filters.quickWinsOnly && <span className="w-2 h-2 rounded-full bg-neutral-950 dark:bg-white animate-pulse ml-1" />}
          </button>
        </div>
        <span className="text-[11px] font-bold text-neutral-600 dark:text-slate-400">
          Instantly highlights most accessible entry points with lowest review barriers.
        </span>
      </div>

      {/* Category Pills Slider */}
      <div role="group" aria-label="Filter by category" className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
        <span className="text-[10px] font-black text-neutral-500 dark:text-slate-400 uppercase tracking-widest shrink-0 mr-1 flex items-center gap-1">
          <Filter className="w-3.5 h-3.5 text-neutral-900 dark:text-white" /> Category:
        </span>
        {CATEGORIES.map((cat) => (
          <button
            key={cat}
            id={`filter-cat-${cat.replace(/\s+/g, '-').toLowerCase()}`}
            onClick={() => setFilters((prev) => ({ ...prev, category: cat }))}
            aria-pressed={filters.category === cat}
            className={`px-3 py-1 text-[11px] font-black uppercase tracking-tight rounded-full transition-all whitespace-nowrap border-2 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none ${
              filters.category === cat
                ? "bg-neutral-900 dark:bg-slate-950 text-white border-neutral-900 dark:border-slate-800 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
                : "bg-neutral-100 dark:bg-slate-800 text-neutral-700 dark:text-slate-300 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-200 dark:hover:bg-slate-700 border-neutral-300 dark:border-slate-700"
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {/* Main Filter Controls Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-8 gap-3 pt-3 border-t-2 border-neutral-900/10 dark:border-slate-800">
        
        {/* Gap Type */}
        <div>
          <label htmlFor="filter-gap-type" className="block text-[10px] font-black text-neutral-700 dark:text-slate-300 uppercase tracking-wider mb-1">
            Gap Pattern
          </label>
          <select
            id="filter-gap-type"
            aria-label="Filter by gap pattern"
            value={filters.gapType}
            onChange={(e) => setFilters((prev) => ({ ...prev, gapType: e.target.value }))}
            className="w-full text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl px-2.5 py-1.5 text-neutral-900 dark:text-slate-100 font-bold focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
          >
            {GAP_TYPES.map((gap) => (
              <option key={gap} value={gap}>
                {gap}
              </option>
            ))}
          </select>
        </div>

        {/* Competition Level */}
        <div>
          <label htmlFor="filter-competition" className="block text-[10px] font-black text-neutral-700 dark:text-slate-300 uppercase tracking-wider mb-1">
            Review Ceiling
          </label>
          <select
            id="filter-competition"
            aria-label="Filter by review ceiling level"
            value={filters.competitionLevel}
            onChange={(e) => setFilters((prev) => ({ ...prev, competitionLevel: e.target.value }))}
            className="w-full text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl px-2.5 py-1.5 text-neutral-900 dark:text-slate-100 font-bold focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
          >
            {COMPETITION_LEVELS.map((comp) => (
              <option key={comp} value={comp}>
                {comp}
              </option>
            ))}
          </select>
        </div>

        {/* Minimum Net Margin */}
        <div>
          <label htmlFor="filter-margin" className="block text-[10px] font-black text-neutral-700 dark:text-slate-300 uppercase tracking-wider mb-1">
            Min Net Margin
          </label>
          <select
            id="filter-margin"
            aria-label="Filter by minimum net profit margin"
            value={filters.minMargin}
            onChange={(e) => setFilters((prev) => ({ ...prev, minMargin: Number(e.target.value) }))}
            className="w-full text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl px-2.5 py-1.5 text-neutral-900 dark:text-slate-100 font-bold focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
          >
            <option value={0}>Any Margin</option>
            <option value={30}>&ge; 30% Net Margin</option>
            <option value={35}>&ge; 35% Net Margin</option>
            <option value={40}>&ge; 40% Net Margin</option>
            <option value={45}>&ge; 45% Net Margin</option>
          </select>
        </div>

        {/* Min Monthly Search Volume */}
        <div>
          <label htmlFor="filter-volume" className="block text-[10px] font-black text-neutral-700 dark:text-slate-300 uppercase tracking-wider mb-1">
            Min Search Demand
          </label>
          <select
            id="filter-volume"
            aria-label="Filter by minimum monthly search demand"
            value={filters.minSearchVolume}
            onChange={(e) => setFilters((prev) => ({ ...prev, minSearchVolume: Number(e.target.value) }))}
            className="w-full text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl px-2.5 py-1.5 text-neutral-900 dark:text-slate-100 font-bold focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
          >
            <option value={0}>Any Search</option>
            <option value={10000}>&ge; 10,000 / mo</option>
            <option value={25000}>&ge; 25,000 / mo</option>
            <option value={50000}>&ge; 50,000 / mo</option>
          </select>
        </div>

        {/* Min Estimated Monthly Revenue */}
        <div>
          <label htmlFor="filter-min-revenue" className="block text-[10px] font-black text-neutral-700 dark:text-slate-300 uppercase tracking-wider mb-1">
            Min Est. Revenue
          </label>
          <select
            id="filter-min-revenue"
            aria-label="Filter by minimum estimated monthly revenue"
            value={filters.minEstRevenue || 0}
            onChange={(e) => setFilters((prev) => ({ ...prev, minEstRevenue: Number(e.target.value) }))}
            className="w-full text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl px-2.5 py-1.5 text-neutral-900 dark:text-slate-100 font-bold focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
          >
            <option value={0}>Any Revenue</option>
            <option value={15000}>&ge; $15k / mo</option>
            <option value={30000}>&ge; $30k / mo</option>
            <option value={60000}>&ge; $60k / mo</option>
            <option value={100000}>&ge; $100k / mo</option>
          </select>
        </div>

        {/* Launch Difficulty KDI */}
        <div>
          <label htmlFor="filter-difficulty" className="block text-[10px] font-black text-neutral-700 dark:text-slate-300 uppercase tracking-wider mb-1">
            Launch Difficulty
          </label>
          <select
            id="filter-difficulty"
            aria-label="Filter by launch difficulty tier"
            value={filters.launchDifficultyTier || "All Tiers"}
            onChange={(e) => setFilters((prev) => ({ ...prev, launchDifficultyTier: e.target.value }))}
            className="w-full text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl px-2.5 py-1.5 text-neutral-900 dark:text-slate-100 font-bold focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
          >
            <option value="All Tiers">All Tiers</option>
            <option value="Easy">Easy (KDI &lt; 35)</option>
            <option value="Moderate">Moderate (KDI &lt; 55)</option>
            <option value="Competitive">Competitive (KDI &gt; 55)</option>
          </select>
        </div>

        {/* Max Top 10 Review Barrier */}
        <div>
          <label htmlFor="filter-reviews" className="block text-[10px] font-black text-neutral-700 dark:text-slate-300 uppercase tracking-wider mb-1">
            Review Barrier
          </label>
          <select
            id="filter-reviews"
            aria-label="Filter by maximum review barrier"
            value={filters.maxReviews}
            onChange={(e) => setFilters((prev) => ({ ...prev, maxReviews: Number(e.target.value) }))}
            className="w-full text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl px-2.5 py-1.5 text-neutral-900 dark:text-slate-100 font-bold focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
          >
            <option value={1000}>Any Review Count</option>
            <option value={150}>&lt; 150 Avg Reviews (Ultra Easy)</option>
            <option value={250}>&lt; 250 Avg Reviews (Low)</option>
            <option value={400}>&lt; 400 Avg Reviews (Moderate)</option>
          </select>
        </div>

        {/* Sort By */}
        <div>
          <label htmlFor="filter-sort-by" className="block text-[10px] font-black text-neutral-700 dark:text-slate-300 uppercase tracking-wider mb-1">
            Sort Opportunities
          </label>
          <select
            id="filter-sort-by"
            aria-label="Sort opportunity cards"
            value={filters.sortBy}
            onChange={(e) => setFilters((prev) => ({ ...prev, sortBy: e.target.value as any }))}
            className="w-full text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl px-2.5 py-1.5 text-neutral-900 dark:text-slate-100 font-bold focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
          >
            <option value="score">Opportunity Score</option>
            <option value="margin">Net Profit Margin %</option>
            <option value="volume">Monthly Search Volume</option>
            <option value="revenue">Monthly Revenue ($)</option>
            <option value="velocity">Sales Velocity</option>
            <option value="competition">Lowest Reviews</option>
          </select>
        </div>

      </div>

      {/* Summary Strip & Quick Reset */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t-2 border-neutral-900/10 dark:border-slate-800 text-xs text-neutral-700 dark:text-slate-300">
        <div className="flex items-center gap-2">
          <span className="font-bold">
            Showing <strong className="text-neutral-950 dark:text-white font-black px-1.5 py-0.5 bg-neutral-100 dark:bg-slate-800 rounded-md border border-neutral-300 dark:border-slate-700">{filteredCount}</strong> of {totalCount} verified gap opportunities
          </span>
          {isFiltered && (
            <button
              id="reset-filters-btn"
              onClick={resetFilters}
              aria-label="Reset all filters"
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-neutral-900 dark:bg-slate-800 hover:bg-neutral-800 text-white font-black uppercase text-[10px] shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none transition-all"
            >
              <RotateCcw className="w-3 h-3" /> Reset
            </button>
          )}
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-1.5 text-[11px] text-emerald-950 dark:text-emerald-300 font-bold bg-emerald-100 dark:bg-emerald-950/50 px-3 py-1 rounded-full border-2 border-emerald-600 dark:border-emerald-800">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
            <span>FBA Sweet Spot: $20-$45 Price &amp; &lt;200 Reviews</span>
          </div>

          <button
            onClick={openAIGapScanner}
            aria-label="Open custom AI discovery scanner"
            className="inline-flex items-center gap-1 text-indigo-700 dark:text-indigo-400 hover:text-indigo-900 dark:hover:text-indigo-300 font-black uppercase text-[11px] tracking-wide focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none rounded-lg transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            <span>Custom AI Discovery &rarr;</span>
          </button>
        </div>
      </div>
    </div>
  );
};
