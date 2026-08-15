import React from "react";
import { X, CheckCircle2, TrendingUp, DollarSign, Package, Scale, ArrowRight } from "lucide-react";
import { NicheOpportunity } from "../types";
import { sanitizeDisplayText, formatCurrency, formatNumber, formatPercent } from "../utils/sanitizeText";

interface NicheComparisonModalProps {
  niches: NicheOpportunity[];
  onClose: () => void;
  onSelectNiche: (niche: NicheOpportunity) => void;
  onRemoveFromCompare: (id: string) => void;
}

export const NicheComparisonModal: React.FC<NicheComparisonModalProps> = ({
  niches,
  onClose,
  onSelectNiche,
  onRemoveFromCompare,
}) => {
  if (niches.length === 0) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-neutral-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 md:p-6 animate-in fade-in duration-150">
      <div 
        id="niche-comparison-modal"
        className="relative bg-white w-full max-w-5xl rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] border-2 border-neutral-900 overflow-hidden flex flex-col max-h-[90vh] my-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-6 bg-neutral-900 text-white flex items-center justify-between border-b-2 border-neutral-900">
          <div>
            <h3 className="text-xl font-black tracking-tight text-white">Side-by-Side Niche Comparison ({niches.length} Selected)</h3>
            <p className="text-xs sm:text-sm text-neutral-300 font-medium mt-0.5">
              Evaluate margin health, competition barrier, and search demand side-by-side.
            </p>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl bg-neutral-800 border-2 border-neutral-700 text-neutral-300 hover:text-white hover:bg-neutral-700 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Comparison Matrix Table */}
        <div className="p-6 sm:p-8 overflow-x-auto snap-x flex-1 bg-neutral-50 [scrollbar-width:thin]">
          <div className="grid grid-cols-1 md:grid-flow-col gap-4 min-w-[650px]">
            {niches.map((niche) => (
              <div 
                key={niche.id}
                className="bg-white border-2 border-neutral-900 rounded-3xl p-5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex flex-col justify-between space-y-4 snap-start"
              >
                {/* Card Top */}
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-400 text-neutral-950 border border-neutral-900">
                      {niche.gapType}
                    </span>
                    <button
                      onClick={() => onRemoveFromCompare(niche.id)}
                      className="text-xs font-bold text-neutral-500 hover:text-rose-600 transition-colors"
                    >
                      Remove
                    </button>
                  </div>

                  <h4 className="text-sm font-black text-neutral-900 line-clamp-2">
                    {sanitizeDisplayText(niche.title)}
                  </h4>
                  <div className="text-xs font-bold text-neutral-600 uppercase tracking-wide">{niche.category}</div>
                </div>

                {/* Metrics Table Block */}
                <div className="space-y-2 pt-3 border-t-2 border-neutral-100 text-xs">
                  <div className="flex justify-between py-1 border-b border-neutral-200">
                    <span className="text-neutral-600 font-medium">Opportunity Score:</span>
                    <strong className="text-amber-600 font-black">{niche.opportunityScore}/100</strong>
                  </div>

                  <div className="flex justify-between py-1 border-b border-neutral-200">
                    <span className="text-neutral-600 font-medium">Retail Price:</span>
                    <strong className="text-neutral-900 font-black">{formatCurrency(niche.avgSellingPrice)}</strong>
                  </div>

                  <div className="flex justify-between py-1 border-b border-neutral-200">
                    <span className="text-neutral-600 font-medium">Net Margin %:</span>
                    <strong className="text-emerald-700 font-black">{formatPercent(niche.unitEconomics?.netProfitMargin)}</strong>
                  </div>

                  <div className="flex justify-between py-1 border-b border-neutral-200">
                    <span className="text-neutral-600 font-medium">Net Profit / Unit:</span>
                    <strong className="text-emerald-700 font-black">{formatCurrency(niche.unitEconomics?.netProfitPerUnit)}</strong>
                  </div>

                  <div className="flex justify-between py-1 border-b border-neutral-200">
                    <span className="text-neutral-600 font-medium">Search Volume:</span>
                    <strong className="text-neutral-900 font-black">{formatNumber(niche.monthlySearchVolume)}/mo</strong>
                  </div>

                  <div className="flex justify-between py-1 border-b border-neutral-200">
                    <span className="text-neutral-600 font-medium">Top 10 Reviews:</span>
                    <strong className="text-neutral-900 font-black">{niche.avgReviewsTop10 ?? "N/A"} ({niche.competitionLevel})</strong>
                  </div>

                  <div className="flex justify-between py-1 border-b border-neutral-200">
                    <span className="text-neutral-600 font-medium">Target FOB:</span>
                    <strong className="text-neutral-900 font-black">{sanitizeDisplayText(niche.sourcingSpecs?.targetFobPrice)}</strong>
                  </div>

                  <div className="flex justify-between py-1">
                    <span className="text-neutral-600 font-medium">Factory MOQ:</span>
                    <strong className="text-neutral-900 font-black">{niche.sourcingSpecs?.suggestedMoq ?? "N/A"} units</strong>
                  </div>
                </div>

                {/* Card CTA */}
                <button
                  onClick={() => {
                    onSelectNiche(niche);
                    onClose();
                  }}
                  className="w-full py-2.5 bg-amber-400 hover:bg-amber-300 text-neutral-950 font-black uppercase tracking-tight text-xs rounded-xl border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all flex items-center justify-center gap-1 active:translate-x-0.5 active:translate-y-0.5"
                >
                  <span>Open Full Dossier</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-white border-t-2 border-neutral-900 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2.5 bg-neutral-900 text-white text-xs font-black uppercase tracking-tight rounded-xl border-2 border-neutral-900 hover:bg-neutral-800 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-0.5 active:translate-y-0.5"
          >
            Done Comparing
          </button>
        </div>
      </div>
    </div>
  );
};
