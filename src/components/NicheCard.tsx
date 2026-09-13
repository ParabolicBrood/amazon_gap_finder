import React, { useState } from "react";
import { motion, useMotionValue, useTransform } from "motion/react";
import { 
  TrendingUp, 
  Bookmark, 
  ArrowUpRight, 
  AlertCircle, 
  CheckCircle2, 
  DollarSign, 
  BarChart3, 
  Layers,
  Sparkles,
  ShieldCheck
} from "lucide-react";
import { NicheOpportunity } from "../types";
import { sanitizeDisplayText, formatCurrency } from "../utils/sanitizeText";

interface NicheCardProps {
  niche: NicheOpportunity;
  onSelect: (niche: NicheOpportunity) => void;
  onToggleBookmark: (id: string, e: React.MouseEvent | React.TouchEvent | any) => void;
  isBookmarked: boolean;
  onOpenCalculator: (niche: NicheOpportunity, e: React.MouseEvent) => void;
  onInspectXRay?: (niche: NicheOpportunity, e: React.MouseEvent) => void;
  onOpenEvidenceLedger?: (niche: NicheOpportunity, e: React.MouseEvent) => void;
  isSelectedForCompare: boolean;
  onToggleCompare: (id: string) => void;
  index?: number;
}

/**
 * Bolt Performance Optimization:
 * Wrap NicheCard in React.memo to prevent unnecessary component re-renders when parent state
 * (such as active tab changes, global search queries, drawer toggles, or unrelated filters) changes.
 */
export const NicheCard: React.FC<NicheCardProps> = React.memo(({
  niche,
  onSelect,
  onToggleBookmark,
  isBookmarked,
  onOpenCalculator,
  onInspectXRay,
  onOpenEvidenceLedger,
  isSelectedForCompare,
  onToggleCompare,
  index = 0,
}) => {
  const [dragOffset, setDragOffset] = useState(0);

  const getGapBadgeClass = (gapType: string) => {
    switch (gapType) {
      case "Feature Gap":
        return "bg-amber-300 text-neutral-950 border-neutral-900";
      case "Audience Gap":
        return "bg-indigo-200 text-indigo-950 border-neutral-900";
      case "Price Gap":
        return "bg-emerald-200 text-emerald-950 border-neutral-900";
      case "Listing Quality Gap":
        return "bg-purple-200 text-purple-950 border-neutral-900";
      default:
        return "bg-neutral-200 text-neutral-950 border-neutral-900";
    }
  };

  const getScoreColor = (score: number) => {
    if (score >= 92) return "text-emerald-950 bg-emerald-300 border-neutral-900";
    if (score >= 85) return "text-teal-950 bg-teal-200 border-neutral-900";
    return "text-amber-950 bg-amber-200 border-neutral-900";
  };

  const getCompetitionDensityStyle = (level: string, reviews: number) => {
    if (level === 'Very Low' || level === 'Low' || reviews < 150) {
      return { label: 'Low Competition', className: 'bg-emerald-100 text-emerald-900 border-emerald-300' };
    }
    if (level === 'Moderate' || (reviews >= 150 && reviews <= 350)) {
      return { label: 'Moderate Comp', className: 'bg-amber-100 text-amber-900 border-amber-300' };
    }
    return { label: 'High Density', className: 'bg-rose-100 text-rose-900 border-rose-300' };
  };

  const topFlaw = niche.reviewFlaws[0];
  const compStyle = getCompetitionDensityStyle(niche.competitionLevel, niche.avgReviewsTop10);

  return (
    <div className="relative overflow-hidden rounded-3xl">
      {/* Swipe reveal background indicator */}
      <div className={`absolute inset-0 rounded-3xl flex items-center px-6 transition-colors font-black text-xs uppercase tracking-wider ${
        isBookmarked ? "bg-rose-500 text-white justify-end" : "bg-amber-400 text-neutral-950 justify-start"
      }`}>
        <div className="flex items-center gap-2">
          <Bookmark className="w-5 h-5 fill-current" />
          <span>{isBookmarked ? "Remove Bookmark" : "Swipe to Save"}</span>
        </div>
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 24, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.3, delay: index * 0.04, ease: "easeOut" }}
        layout
        drag="x"
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.4}
        onDrag={(e, info) => setDragOffset(info.offset.x)}
        onDragEnd={(e, info) => {
          if (Math.abs(info.offset.x) > 80) {
            onToggleBookmark(niche.id, e);
          }
          setDragOffset(0);
        }}
        id={`niche-card-${niche.id}`}
        onClick={() => {
          if (Math.abs(dragOffset) < 5) {
            onSelect(niche);
          }
        }}
        className={`relative bg-white dark:bg-slate-900 rounded-3xl border-2 border-neutral-900 dark:border-slate-800 transition-all duration-150 cursor-pointer flex flex-col justify-between overflow-hidden touch-pan-y ${
          isSelectedForCompare 
            ? "ring-4 ring-indigo-500/40 shadow-[6px_6px_0px_0px_rgba(79,70,229,1)] dark:shadow-none"
            : "shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] dark:hover:shadow-none hover:-translate-y-0.5"
        }`}
      >
        {/* Top Header Strip */}
        <div className="p-5 pb-4">
          <div className="flex items-start justify-between gap-2.5 mb-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-black text-neutral-500 dark:text-slate-400 uppercase tracking-widest bg-neutral-100 dark:bg-slate-800 px-2 py-0.5 rounded-full border border-neutral-300 dark:border-slate-700">
                {niche.category}
              </span>
              <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border-2 ${getGapBadgeClass(niche.gapType)}`}>
                {niche.gapType}
              </span>
              <span 
                className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border-2 ${compStyle.className}`}
                title={`Competition Density: ${niche.competitionLevel} (${niche.avgReviewsTop10} avg reviews)`}
              >
                {compStyle.label}
              </span>
            </div>

            {/* Top Actions: Compare & Bookmark */}
            <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
              <label className="flex items-center gap-1.5 text-[11px] font-black text-neutral-800 dark:text-slate-200 hover:text-neutral-950 dark:hover:text-white cursor-pointer bg-neutral-100 dark:bg-slate-800 hover:bg-neutral-200 dark:hover:bg-slate-700 px-2.5 py-1 rounded-full border border-neutral-300 dark:border-slate-700">
                <input
                  type="checkbox"
                  checked={isSelectedForCompare}
                  onChange={() => onToggleCompare(niche.id)}
                  className="w-3.5 h-3.5 rounded text-indigo-600 focus:ring-indigo-500 border-neutral-400 dark:border-slate-600"
                />
                <span className="hidden sm:inline uppercase text-[10px]">Compare</span>
              </label>

              <button
                id={`bookmark-btn-${niche.id}`}
                onClick={(e) => onToggleBookmark(niche.id, e)}
                aria-label={isBookmarked ? "Remove niche from watchlist" : "Save niche to watchlist"}
                title={isBookmarked ? "Remove from saved" : "Save niche to watchlist"}
                className={`p-1.5 rounded-xl border-2 border-neutral-900 dark:border-slate-700 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600 ${
                  isBookmarked
                    ? "bg-amber-400 text-neutral-950 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
                    : "bg-white dark:bg-slate-800 text-neutral-700 dark:text-slate-300 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-slate-700 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
                }`}
              >
                <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? "fill-neutral-950 text-neutral-950" : ""}`} />
              </button>
            </div>
          </div>

          {/* Title & Opportunity Score Pill */}
          <div className="flex items-start justify-between gap-3 mb-2.5">
            <h3 className="text-base font-black text-neutral-900 dark:text-white leading-snug group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors line-clamp-2">
              {sanitizeDisplayText(niche.title)}
            </h3>
            <div 
              className={`shrink-0 flex flex-col items-center justify-center px-2.5 py-1 rounded-2xl border-2 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none ${getScoreColor(niche.opportunityScore)}`}
              title="Opportunity Score (out of 100)"
            >
              <span className="text-sm font-black leading-none">{niche.opportunityScore}</span>
              <span className="text-[8px] uppercase tracking-wider font-black">SCORE</span>
            </div>
          </div>

          {/* Short Summary */}
          <p className="text-xs font-medium text-neutral-600 dark:text-slate-400 line-clamp-2 leading-relaxed mb-4">
            {sanitizeDisplayText(niche.summary)}
          </p>

          {/* Bento Metrics 2x2 Grid */}
          <div className="grid grid-cols-2 gap-2 p-3 bg-neutral-100 dark:bg-slate-950 rounded-2xl border-2 border-neutral-900 dark:border-slate-800 mb-3.5">
            <div className="bg-white dark:bg-slate-900 p-2 rounded-xl border border-neutral-300 dark:border-slate-800">
              <div className="text-[9px] uppercase font-black tracking-wider text-neutral-500 dark:text-slate-400">Est. Revenue</div>
              <div className="text-xs font-black text-neutral-900 dark:text-white mt-0.5">
                ${(niche.avgMonthlyRevenue / 1000).toFixed(1)}k<span className="text-[10px] font-bold text-neutral-500 dark:text-slate-400">/mo</span>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-2 rounded-xl border border-neutral-300 dark:border-slate-800">
              <div className="text-[9px] uppercase font-black tracking-wider text-neutral-500 dark:text-slate-400">Search Demand</div>
              <div className="text-xs font-black text-neutral-900 dark:text-white mt-0.5 flex items-center justify-between">
                <span>{(niche.monthlySearchVolume / 1000).toFixed(1)}k</span>
                <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-black">+{niche.searchTrendPercentage}%</span>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-2 rounded-xl border border-neutral-300 dark:border-slate-800">
              <div className="text-[9px] uppercase font-black tracking-wider text-neutral-500 dark:text-slate-400">Top 10 Reviews</div>
              <div className="text-xs font-black text-neutral-900 dark:text-white mt-0.5 flex items-center justify-between">
                <span>{niche.avgReviewsTop10}</span>
                <span className="text-[9px] font-black uppercase text-indigo-600 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 px-1 py-0.2 rounded border border-indigo-200 dark:border-indigo-800">{niche.competitionLevel}</span>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 p-2 rounded-xl border border-neutral-300 dark:border-slate-800">
              <div className="text-[9px] uppercase font-black tracking-wider text-neutral-500 dark:text-slate-400">Net Margin</div>
              <div className="text-xs font-black text-emerald-700 dark:text-emerald-400 mt-0.5">
                {niche.unitEconomics?.netProfitMargin !== undefined ? `${niche.unitEconomics.netProfitMargin.toFixed(1)}%` : "N/A"} <span className="text-[10px] text-neutral-500 dark:text-slate-400 font-bold">({formatCurrency(niche.unitEconomics?.netProfitPerUnit)})</span>
              </div>
            </div>
          </div>

          {/* Flaw vs Solution highlight banner */}
          {topFlaw && (
            <div className="p-3 rounded-2xl bg-orange-50 dark:bg-amber-950/40 border-2 border-orange-600/70 dark:border-amber-800 text-[11px] space-y-1.5">
              <div className="flex items-start gap-1.5 text-neutral-900 dark:text-slate-100">
                <AlertCircle className="w-3.5 h-3.5 text-orange-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <span className="line-clamp-1 text-neutral-800 dark:text-slate-200"><strong className="text-orange-950 dark:text-amber-300 font-black">Pain ({topFlaw.percentageOfComplaints}%):</strong> {sanitizeDisplayText(topFlaw.flaw)}</span>
              </div>
              <div className="flex items-start gap-1.5 text-neutral-900 dark:text-slate-100">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                <span className="line-clamp-1 text-emerald-950 dark:text-emerald-300 font-bold"><strong className="text-emerald-900 dark:text-emerald-200 font-black">Fix:</strong> {sanitizeDisplayText(topFlaw.solutionBlueprint)}</span>
              </div>
            </div>
          )}
        </div>

        {/* Card Footer Actions */}
        <div className="px-5 py-3.5 bg-neutral-100 dark:bg-slate-950 border-t-2 border-neutral-900 dark:border-slate-800 flex items-center justify-between gap-2">
          <div className="text-[11px] font-bold text-neutral-700 dark:text-slate-300">
            Target Price: <strong className="text-neutral-900 dark:text-white font-black">{formatCurrency(niche.avgSellingPrice)}</strong>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {onInspectXRay && (
              <button
                id={`xray-quick-btn-${niche.id}`}
                onClick={(e) => onInspectXRay(niche, e)}
                aria-label="Inspect with competitor X-Ray and PPC Intelligence"
                className="px-2.5 py-1.5 text-[11px] font-black uppercase text-indigo-950 hover:text-white bg-indigo-100 hover:bg-indigo-600 border-2 border-neutral-900 rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-0.5 active:translate-y-0.5 transition-all flex items-center gap-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                title="Inspect with Competitor X-Ray & PPC Intelligence"
              >
                <BarChart3 className="w-3 h-3 text-indigo-600 group-hover:text-white" />
                <span>X-Ray</span>
              </button>
            )}

            {onOpenEvidenceLedger && (
              <button
                id={`evidence-btn-${niche.id}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenEvidenceLedger(niche, e);
                }}
                aria-label="Inspect evidence ledger and provenance audit"
                className="px-2 py-1.5 text-[11px] font-black uppercase text-amber-950 bg-amber-200 hover:bg-amber-300 border-2 border-neutral-900 rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-0.5 active:translate-y-0.5 transition-all flex items-center gap-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
                title="Inspect Evidence Ledger & Provenance Audit"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span className="hidden xl:inline">Evidence</span>
              </button>
            )}
            
            <button
              id={`inspect-dossier-btn-${niche.id}`}
              aria-label="Open niche dossier details"
              className="flex items-center gap-1 px-3 py-1.5 text-[11px] font-black uppercase text-white bg-neutral-900 hover:bg-neutral-800 border-2 border-neutral-900 rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-0.5 active:translate-y-0.5 transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-600"
            >
              <span>Dossier</span>
              <ArrowUpRight className="w-3 h-3 stroke-[2.5]" />
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
});
