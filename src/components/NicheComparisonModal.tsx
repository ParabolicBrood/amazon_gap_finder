import React, { useState, useEffect } from "react";
import { 
  X, 
  CheckCircle2, 
  TrendingUp, 
  DollarSign, 
  Package, 
  Scale, 
  ArrowRight,
  BarChart3,
  PieChart
} from "lucide-react";
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  Legend, 
  ResponsiveContainer, 
  CartesianGrid 
} from "recharts";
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
  const [activeTab, setActiveTab] = useState<"cards" | "chart">("cards");

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  if (niches.length === 0) return null;

  // Prepare chart data comparing key metrics
  const chartData = [
    {
      metric: "Opp. Score (/100)",
      ...niches.reduce((acc, n, idx) => ({ ...acc, [`prod${idx + 1}`]: n.opportunityScore }), {}),
    },
    {
      metric: "Net Margin (%)",
      ...niches.reduce((acc, n, idx) => ({ ...acc, [`prod${idx + 1}`]: Math.round((n.unitEconomics?.netProfitMargin ?? 0) * 100) }), {}),
    },
    {
      metric: "Search Vol (k/mo)",
      ...niches.reduce((acc, n, idx) => ({ ...acc, [`prod${idx + 1}`]: Math.round((n.monthlySearchVolume ?? 0) / 1000) }), {}),
    },
    {
      metric: "Retail Price ($)",
      ...niches.reduce((acc, n, idx) => ({ ...acc, [`prod${idx + 1}`]: Math.round(n.avgSellingPrice ?? 0) }), {}),
    },
  ];

  const productColors = ["#f59e0b", "#10b981", "#6366f1"];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="niche-comparison-modal-title"
      className="fixed inset-0 z-50 overflow-y-auto bg-neutral-950/80 backdrop-blur-sm dark:bg-black/85 flex items-center justify-center p-3 sm:p-4 md:p-6 animate-in fade-in duration-150"
    >
      <div 
        id="niche-comparison-modal"
        className="relative bg-white dark:bg-slate-900 text-neutral-900 dark:text-slate-100 w-full max-w-5xl rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] dark:shadow-none border-2 border-neutral-900 dark:border-slate-800 overflow-hidden flex flex-col max-h-[95vh] my-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-6 bg-neutral-900 dark:bg-slate-950 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b-2 border-neutral-900 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-full bg-amber-400 text-neutral-950 text-[10px] font-black uppercase tracking-wider">
                Multi-Product Lab
              </span>
              <span className="text-xs text-neutral-400 dark:text-slate-400 font-bold">{niches.length} / 3 Selected</span>
            </div>
            <h3 id="niche-comparison-modal-title" className="text-xl font-black tracking-tight text-white mt-1">Side-by-Side Niche Comparison</h3>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
            <div role="tablist" className="bg-neutral-800 dark:bg-slate-800 p-1 rounded-xl border border-neutral-700 dark:border-slate-700 flex items-center gap-1">
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "cards"}
                onClick={() => setActiveTab("cards")}
                className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-tight transition-all flex items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-hidden ${
                  activeTab === "cards" 
                    ? "bg-amber-400 text-neutral-950 shadow-[2px_2px_0px_0px_rgba(0,0,0,0.5)] dark:shadow-none"
                    : "text-neutral-300 dark:text-slate-400 hover:text-white"
                }`}
              >
                <Scale className="w-3.5 h-3.5" />
                <span>Matrix Cards</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === "chart"}
                onClick={() => setActiveTab("chart")}
                className={`px-3 py-1.5 rounded-lg text-xs font-black uppercase tracking-tight transition-all flex items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-hidden ${
                  activeTab === "chart" 
                    ? "bg-amber-400 text-neutral-950 shadow-[2px_2px_0px_0px_rgba(0,0,0,0.5)] dark:shadow-none"
                    : "text-neutral-300 dark:text-slate-400 hover:text-white"
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Recharts Benchmark</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="p-2 rounded-xl bg-neutral-800 dark:bg-slate-800 border-2 border-neutral-700 dark:border-slate-700 text-neutral-300 dark:text-slate-400 hover:text-white hover:bg-neutral-700 transition-colors focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-hidden"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 sm:p-8 overflow-y-auto flex-1 bg-neutral-50 dark:bg-slate-950/50 [scrollbar-width:thin]">
          {activeTab === "cards" ? (
            <div className="overflow-x-auto snap-x">
              <div className="grid grid-cols-1 md:grid-flow-col gap-4 min-w-[650px]">
                {niches.map((niche, idx) => (
                  <div 
                    key={niche.id}
                    className="bg-white border-2 border-neutral-900 rounded-3xl p-5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex flex-col justify-between space-y-4 snap-start relative"
                  >
                    {/* Badge Indicator */}
                    <div className="absolute -top-3 left-6 px-3 py-0.5 rounded-full bg-neutral-900 text-white text-[10px] font-black uppercase tracking-wider border border-neutral-900 shadow-sm">
                      Product #{idx + 1}
                    </div>

                    {/* Card Top */}
                    <div className="space-y-2 pt-2">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-[10px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-400 text-neutral-950 border border-neutral-900">
                          {niche.gapType}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRemoveFromCompare(niche.id)}
                          aria-label={`Remove ${sanitizeDisplayText(niche.title)} from comparison`}
                          className="text-xs font-bold text-neutral-500 hover:text-rose-600 transition-colors focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:outline-hidden rounded-sm px-1"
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
                      type="button"
                      onClick={() => {
                        onSelectNiche(niche);
                        onClose();
                      }}
                      aria-label={`Open full dossier for ${sanitizeDisplayText(niche.title)}`}
                      className="w-full py-2.5 bg-amber-400 hover:bg-amber-300 text-neutral-950 font-black uppercase tracking-tight text-xs rounded-xl border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all flex items-center justify-center gap-1 active:translate-x-0.5 active:translate-y-0.5 focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-hidden"
                    >
                      <span>Open Full Dossier</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="bg-white border-2 border-neutral-900 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h4 className="text-base font-black text-neutral-900">Multi-Metric Product Benchmarking</h4>
                  <p className="text-xs text-neutral-500">
                    Comparing Opportunity Scores, Net Margins (%), Search Volume (k), and Retail Prices ($).
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {niches.map((n, idx) => (
                    <div key={n.id} className="flex items-center gap-2 text-xs font-bold bg-neutral-100 px-3 py-1.5 rounded-xl border border-neutral-300">
                      <span className="w-3 h-3 rounded-full border border-neutral-900" style={{ backgroundColor: productColors[idx] }} />
                      <span className="truncate max-w-[140px]" title={n.title}>Prod #{idx + 1}: {sanitizeDisplayText(n.title)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Recharts BarChart */}
              <div className="w-full h-[360px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 20, right: 30, left: 10, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e5e5" />
                    <XAxis dataKey="metric" tick={{ fill: "#171717", fontSize: 12, fontWeight: 700 }} />
                    <YAxis tick={{ fill: "#171717", fontSize: 12 }} />
                    <Tooltip 
                      contentStyle={{ backgroundColor: "#171717", borderRadius: "12px", border: "2px solid #171717", color: "#fff", fontSize: "12px" }}
                      formatter={(val: any, name: string) => {
                        const prodIndex = parseInt(name.replace("prod", "")) - 1;
                        const nicheName = niches[prodIndex]?.title ? sanitizeDisplayText(niches[prodIndex].title) : name;
                        return [val, `Product ${prodIndex + 1}: ${nicheName}`];
                      }}
                    />
                    <Legend 
                      formatter={(value) => {
                        const prodIndex = parseInt(value.replace("prod", "")) - 1;
                        return `Product #${prodIndex + 1}`;
                      }} 
                    />
                    {niches.map((_, idx) => (
                      <Bar 
                        key={`prod${idx + 1}`} 
                        dataKey={`prod${idx + 1}`} 
                        fill={productColors[idx]} 
                        radius={[6, 6, 0, 0]} 
                      />
                    ))}
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Quick Summary Highlights */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                {niches.map((n, idx) => (
                  <div key={n.id} className="bg-neutral-50 p-4 rounded-2xl border-2 border-neutral-200 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md text-white" style={{ backgroundColor: productColors[idx] }}>
                        Product #{idx + 1}
                      </span>
                      <span className="text-xs font-black text-amber-600">Score: {n.opportunityScore}/100</span>
                    </div>
                    <div className="text-xs font-bold text-neutral-900 line-clamp-1">{sanitizeDisplayText(n.title)}</div>
                    <div className="grid grid-cols-2 gap-2 text-[11px] text-neutral-600 pt-1 border-t border-neutral-200">
                      <div>Margin: <strong className="text-emerald-700">{formatPercent(n.unitEconomics?.netProfitMargin)}</strong></div>
                      <div>Search: <strong className="text-neutral-900">{formatNumber(n.monthlySearchVolume)}/mo</strong></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 bg-white border-t-2 border-neutral-900 flex items-center justify-between">
          <span className="text-xs font-bold text-neutral-500">
            {activeTab === "cards" ? "Toggle to Recharts Benchmark to view side-by-side graphical metrics." : "Showing comparative multi-metric benchmark bars."}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison modal"
            className="px-5 py-2.5 bg-neutral-900 text-white text-xs font-black uppercase tracking-tight rounded-xl border-2 border-neutral-900 hover:bg-neutral-800 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-0.5 active:translate-y-0.5 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-hidden"
          >
            Done Comparing
          </button>
        </div>
      </div>
    </div>
  );
};

