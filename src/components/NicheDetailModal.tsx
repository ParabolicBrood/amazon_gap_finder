import React, { useState } from "react";
import { 
  X, 
  Bookmark, 
  Share2, 
  DollarSign, 
  TrendingUp, 
  AlertTriangle, 
  CheckCircle2, 
  Factory, 
  Search, 
  FileText, 
  Copy, 
  Check, 
  ShieldCheck, 
  Package, 
  Scale, 
  Sparkles,
  ArrowRight,
  Sliders
} from "lucide-react";
import { 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell, 
  Tooltip as RechartsTooltip, 
  Legend 
} from "recharts";
import { NicheOpportunity } from "../types";
import { sanitizeDisplayText, formatCurrency, formatNumber, formatPercent } from "../utils/sanitizeText";
import { EvidenceLedgerModal } from "./EvidenceLedgerModal";
import { evaluatePathBRegulatoryGate } from "../services/pathBRegulatoryFilter";

interface NicheDetailModalProps {
  niche: NicheOpportunity | null;
  onClose: () => void;
  onToggleBookmark: (id: string, e: React.MouseEvent) => void;
  isBookmarked: boolean;
  onOpenListingOptimizer?: (params: {
    productTitle: string;
    coreKeyword?: string;
    category?: string;
    gapKeywords?: string[];
    competitorWeaknesses?: string[];
    materials?: string[];
  }) => void;
  onOpenReviewMiner?: (params: { targetProductOrAsin: string; category: string }) => void;
  onOpenAlibabaRfq?: (params: {
    productTitle: string;
    category: string;
    targetFobPrice: number;
    retailPrice: number;
    materials: string[];
  }) => void;
}

export const NicheDetailModal: React.FC<NicheDetailModalProps> = ({
  niche,
  onClose,
  onToggleBookmark,
  isBookmarked,
  onOpenListingOptimizer,
  onOpenReviewMiner,
  onOpenAlibabaRfq
}) => {
  if (!niche) return null;

  const [activeTab, setActiveTab] = useState<'gap' | 'fba' | 'sourcing' | 'keywords' | 'listing'>('gap');
  const [copiedSection, setCopiedSection] = useState<string | null>(null);
  const [isEvidenceLedgerOpen, setIsEvidenceLedgerOpen] = useState<boolean>(false);

  const regGateResult = evaluatePathBRegulatoryGate(niche.title);

  // Interactive Live FBA Simulator State initialized from niche data
  const [customPrice, setCustomPrice] = useState<number>(niche.avgSellingPrice);
  const [customCogs, setCustomCogs] = useState<number>(niche.unitEconomics.cogsFOB);
  const [customShipping, setCustomShipping] = useState<number>(niche.unitEconomics.shippingDDP);
  const [customPpc, setCustomPpc] = useState<number>(niche.unitEconomics.estimatedPpcCostPerSale);
  const [monthlySalesUnits, setMonthlySalesUnits] = useState<number>(450);

  // Recalculate Unit Economics dynamically
  const referralFee = customPrice * 0.15;
  const fbaFee = niche.unitEconomics.fbaFulfillmentFee;
  const totalCostPerUnit = customCogs + customShipping + referralFee + fbaFee + customPpc;
  const netProfitUnit = Math.max(0, customPrice - totalCostPerUnit);
  const netMarginPct = (netProfitUnit / (customPrice || 1)) * 100;
  const roiPct = (netProfitUnit / (customCogs + customShipping || 1)) * 100;
  const totalMonthlyProfit = netProfitUnit * monthlySalesUnits;
  const initialBatchCost = (customCogs + customShipping) * 500; // 500 units batch

  // Cost breakdown for Recharts
  const costBreakdownData = [
    { name: "Factory COGS", value: Number(customCogs.toFixed(2)), color: "#f59e0b" },
    { name: "Freight Shipping (DDP)", value: Number(customShipping.toFixed(2)), color: "#3b82f6" },
    { name: "Amazon Referral Fee (15%)", value: Number(referralFee.toFixed(2)), color: "#8b5cf6" },
    { name: "FBA Pick & Pack Fee", value: Number(fbaFee.toFixed(2)), color: "#64748b" },
    { name: "Estimated PPC Ad Spend", value: Number(customPpc.toFixed(2)), color: "#ec4899" },
    { name: "Net Profit per Unit", value: Number(netProfitUnit.toFixed(2)), color: "#10b981" },
  ];

  const handleCopyText = (text: string, sectionKey: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSection(sectionKey);
    setTimeout(() => setCopiedSection(null), 2000);
  };

  const getScoreBadge = (score: number) => {
    if (score >= 92) return "bg-emerald-300 text-neutral-950 border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]";
    if (score >= 85) return "bg-amber-300 text-neutral-950 border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]";
    return "bg-orange-300 text-neutral-950 border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]";
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto bg-neutral-950/80 backdrop-blur-sm dark:bg-black/85 flex items-center justify-center p-3 sm:p-4 md:p-6 animate-in fade-in duration-150">
      <div 
        id="niche-detail-modal"
        className="relative bg-white dark:bg-slate-900 text-neutral-900 dark:text-slate-100 w-full max-w-5xl rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] dark:shadow-none border-2 border-neutral-900 dark:border-slate-800 overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="p-5 sm:p-6 bg-neutral-900 dark:bg-slate-950 text-white flex items-start justify-between gap-4 border-b-2 border-neutral-900 dark:border-slate-800 shrink-0">
          <div className="space-y-2 flex-1 pr-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-widest text-neutral-400 dark:text-slate-400">
                {niche.category} &rsaquo; {niche.subCategory}
              </span>
              <span className="text-neutral-600 dark:text-slate-600">•</span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-400 text-neutral-950 border border-neutral-900 dark:border-amber-500">
                {niche.gapType}
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-neutral-800 dark:bg-slate-800 text-neutral-200 dark:text-slate-300 border border-neutral-700 dark:border-slate-700">
                FBA Tier: {niche.unitEconomics.fbaSizeTier} ({niche.unitEconomics.packageWeightLbs} lbs)
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white line-clamp-2">
              {sanitizeDisplayText(niche.title)}
            </h2>

            <p className="text-xs sm:text-sm text-neutral-300 dark:text-slate-400 leading-relaxed max-w-3xl font-normal">
              {sanitizeDisplayText(niche.summary)}
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className={`px-3 py-1.5 rounded-2xl flex flex-col items-center justify-center font-black ${getScoreBadge(niche.opportunityScore)}`}>
              <span className="text-xl leading-none font-black italic">{niche.opportunityScore}</span>
              <span className="text-[8px] uppercase tracking-widest font-black">SCORE</span>
            </div>

            <button
              id="detail-modal-evidence-btn"
              onClick={() => setIsEvidenceLedgerOpen(true)}
              className="px-3 py-2 rounded-2xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-black text-xs uppercase tracking-wider border-2 border-neutral-900 dark:border-amber-500 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none flex items-center gap-1.5 transition-all min-h-[44px]"
              title="Inspect Evidence Ledger & Provenance Audit"
            >
              <ShieldCheck className="w-4 h-4" />
              <span className="hidden sm:inline">Evidence Ledger</span>
            </button>

            <button
              id="detail-modal-bookmark-btn"
              onClick={(e) => onToggleBookmark(niche.id, e)}
              className={`p-2.5 rounded-2xl border-2 border-neutral-900 dark:border-slate-700 transition-all min-h-[44px] min-w-[44px] flex items-center justify-center ${
                isBookmarked 
                  ? "bg-amber-400 text-neutral-950 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
                  : "bg-neutral-800 dark:bg-slate-800 text-neutral-300 dark:text-slate-300 hover:bg-neutral-700 dark:hover:bg-slate-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
              }`}
              title={isBookmarked ? "Saved to Watchlist" : "Save to Watchlist"}
            >
              <Bookmark className={`w-4 h-4 ${isBookmarked ? "fill-neutral-950" : ""}`} />
            </button>

            <button
              id="detail-modal-close-btn"
              onClick={onClose}
              aria-label="Close modal"
              className="p-2.5 rounded-2xl bg-neutral-800 dark:bg-slate-800 border-2 border-neutral-900 dark:border-slate-700 text-neutral-300 dark:text-slate-300 hover:text-white hover:bg-neutral-700 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none transition-colors shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none min-h-[44px] min-w-[44px] flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Regulatory & Compliance Amber Warning Badge */}
        {regGateResult.isPurged && (
          <div className="p-4 px-6 bg-amber-100 dark:bg-amber-950/60 border-b-2 border-neutral-900 dark:border-slate-800 flex items-start gap-3 text-xs shrink-0">
            <div className="w-8 h-8 rounded-xl bg-amber-400 text-neutral-950 flex items-center justify-center shrink-0 border border-neutral-900 font-black">
              <AlertTriangle className="w-4 h-4 text-neutral-950" />
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-black text-amber-950 dark:text-amber-200 uppercase tracking-wider text-xs">
                  ⚠️ Regulatory &amp; Compliance Warning
                </span>
                <span className="px-2 py-0.5 bg-amber-300 dark:bg-amber-900 text-amber-950 dark:text-amber-200 font-extrabold rounded-md text-[10px]">
                  {regGateResult.classification}
                </span>
              </div>
              <p className="font-bold text-amber-950 dark:text-amber-300">
                {regGateResult.purgeReason}
              </p>
              {regGateResult.remediationGuidance && (
                <p className="text-neutral-800 dark:text-slate-200 font-semibold italic mt-0.5">
                  Actionable Remediation: &ldquo;{regGateResult.remediationGuidance}&rdquo;
                </p>
              )}
            </div>
          </div>
        )}

        {/* Quick Snapshot Bento Metrics Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-5 divide-x-2 divide-neutral-900 dark:divide-slate-800 bg-amber-50 dark:bg-slate-950 border-b-2 border-neutral-900 dark:border-slate-800 text-neutral-900 dark:text-slate-100 text-xs shrink-0">
          <div className="p-3.5 text-center">
            <span className="text-neutral-500 dark:text-slate-400 block text-[9px] uppercase font-black tracking-wider">Est. Monthly Sales</span>
            <span className="text-base font-black text-neutral-900 dark:text-white">{formatCurrency(niche.avgMonthlyRevenue)}</span>
          </div>
          <div className="p-3.5 text-center">
            <span className="text-neutral-500 dark:text-slate-400 block text-[9px] uppercase font-black tracking-wider">Search Demand YoY</span>
            <span className="text-base font-black text-neutral-900 dark:text-white">
              {formatNumber(niche.monthlySearchVolume)}{" "}
              <span className="text-emerald-700 dark:text-emerald-400 text-xs font-black">+{niche.searchTrendPercentage}%</span>
            </span>
          </div>
          <div className="p-3.5 text-center">
            <span className="text-neutral-500 dark:text-slate-400 block text-[9px] uppercase font-black tracking-wider">Top 10 Reviews</span>
            <span className="text-base font-black text-neutral-900 dark:text-white">{niche.avgReviewsTop10 ?? "N/A"} revs</span>
          </div>
          <div className="p-3.5 text-center">
            <span className="text-neutral-500 dark:text-slate-400 block text-[9px] uppercase font-black tracking-wider">Brand Dominance</span>
            <span className="text-base font-black text-emerald-800 dark:text-emerald-400">{niche.brandDominancePercent}% (Low)</span>
          </div>
          <div className="p-3.5 text-center col-span-2 sm:col-span-1 bg-emerald-100/70 dark:bg-emerald-950/40">
            <span className="text-emerald-900 dark:text-emerald-300 block text-[9px] uppercase font-black tracking-wider">Target Net Margin</span>
            <span className="text-base font-black text-emerald-900 dark:text-emerald-300">{formatPercent(niche.unitEconomics?.netProfitMargin)}</span>
          </div>
        </div>

        {/* Modal Tab Navigation */}
        <div className="flex border-b-2 border-neutral-900 dark:border-slate-800 px-4 bg-neutral-100 dark:bg-slate-950 overflow-x-auto gap-2 py-2 shrink-0">
          <button
            id="tab-btn-gap"
            onClick={() => setActiveTab('gap')}
            className={`flex items-center gap-1.5 py-2 px-3 text-xs font-black uppercase tracking-tight rounded-xl border-2 transition-all whitespace-nowrap min-h-[44px] ${
              activeTab === 'gap'
                ? "bg-white dark:bg-slate-900 border-neutral-900 dark:border-slate-700 text-neutral-950 dark:text-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
                : "border-transparent text-neutral-600 dark:text-slate-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-200 dark:hover:bg-slate-800"
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
            <span>Review Flaw Miner</span>
          </button>

          <button
            id="tab-btn-fba"
            onClick={() => setActiveTab('fba')}
            className={`flex items-center gap-1.5 py-2 px-3 text-xs font-black uppercase tracking-tight rounded-xl border-2 transition-all whitespace-nowrap min-h-[44px] ${
              activeTab === 'fba'
                ? "bg-white dark:bg-slate-900 border-neutral-900 dark:border-slate-700 text-neutral-950 dark:text-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
                : "border-transparent text-neutral-600 dark:text-slate-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-200 dark:hover:bg-slate-800"
            }`}
          >
            <DollarSign className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Live FBA Economics</span>
          </button>

          <button
            id="tab-btn-sourcing"
            onClick={() => setActiveTab('sourcing')}
            className={`flex items-center gap-1.5 py-2 px-3 text-xs font-black uppercase tracking-tight rounded-xl border-2 transition-all whitespace-nowrap min-h-[44px] ${
              activeTab === 'sourcing'
                ? "bg-white dark:bg-slate-900 border-neutral-900 dark:border-slate-700 text-neutral-950 dark:text-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
                : "border-transparent text-neutral-600 dark:text-slate-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-200 dark:hover:bg-slate-800"
            }`}
          >
            <Factory className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
            <span>Supplier &amp; Sourcing</span>
          </button>

          <button
            id="tab-btn-keywords"
            onClick={() => setActiveTab('keywords')}
            className={`flex items-center gap-1.5 py-2 px-3 text-xs font-black uppercase tracking-tight rounded-xl border-2 transition-all whitespace-nowrap min-h-[44px] ${
              activeTab === 'keywords'
                ? "bg-white dark:bg-slate-900 border-neutral-900 dark:border-slate-700 text-neutral-950 dark:text-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
                : "border-transparent text-neutral-600 dark:text-slate-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-200 dark:hover:bg-slate-800"
            }`}
          >
            <Search className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
            <span>Keywords &amp; PPC</span>
          </button>

          <button
            id="tab-btn-listing"
            onClick={() => setActiveTab('listing')}
            className={`flex items-center gap-1.5 py-2 px-3 text-xs font-black uppercase tracking-tight rounded-xl border-2 transition-all whitespace-nowrap min-h-[44px] ${
              activeTab === 'listing'
                ? "bg-white dark:bg-slate-900 border-neutral-900 dark:border-slate-700 text-neutral-950 dark:text-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
                : "border-transparent text-neutral-600 dark:text-slate-400 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-200 dark:hover:bg-slate-800"
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-neutral-700 dark:text-slate-300" />
            <span>Listing Copy &amp; Launch</span>
          </button>
        </div>

        {/* Modal Body Container */}
        <div className="p-6 overflow-y-auto [-webkit-overflow-scrolling:touch] flex-1 bg-neutral-100 dark:bg-slate-950 space-y-6">

          {/* TAB 1: REVIEW FLAWS & SOLUTION BLUEPRINT */}
          {activeTab === 'gap' && (
            <div className="space-y-6">
              <div className="bg-amber-100 border-2 border-neutral-900 rounded-2xl p-5 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <Sparkles className="w-5 h-5 text-neutral-950 shrink-0 mt-0.5" />
                  <div className="text-xs text-neutral-950 space-y-1">
                    <p className="font-black text-sm uppercase tracking-tight">The Winning Formula: Solve What Competitors Ignore</p>
                    <p className="text-neutral-800 font-medium">
                      We mined thousands of 1-star and 2-star reviews across existing top Amazon listings in this niche. 
                      Fixing these fatal flaws allows your private label product to effortlessly secure 4.8+ ratings and capture market dominance.
                    </p>
                  </div>
                </div>

                {onOpenReviewMiner && (
                  <button
                    onClick={() => onOpenReviewMiner({ targetProductOrAsin: niche.title, category: niche.category })}
                    className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-white rounded-xl text-xs font-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] flex items-center gap-1.5 shrink-0"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
                    <span>Deep Defect Teardown &rarr;</span>
                  </button>
                )}
              </div>

              <div className="space-y-4">
                <h4 className="text-xs font-black uppercase tracking-widest text-neutral-500">
                  Critical 1-Star Review Complaints &amp; Engineering Solutions
                </h4>

                <div className="grid gap-4">
                  {niche.reviewFlaws.map((flaw, idx) => (
                    <div 
                      key={idx}
                      className="bg-white border-2 border-neutral-900 rounded-2xl p-5 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] space-y-3"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-start gap-2.5 text-rose-950">
                          <span className="w-6 h-6 rounded-full bg-rose-500 text-white font-black text-xs flex items-center justify-center shrink-0 border border-neutral-900">
                            {idx + 1}
                          </span>
                          <div>
                            <span className="text-[10px] font-black uppercase tracking-widest text-rose-700 bg-rose-100 px-2 py-0.5 rounded-full border border-rose-300">
                              Buyer Pain Point ({flaw.percentageOfComplaints}% of Returns)
                            </span>
                            <p className="text-sm font-bold text-neutral-900 mt-1">
                              &ldquo;{flaw.flaw}&rdquo;
                            </p>
                          </div>
                        </div>
                      </div>

                      <div className="pl-8 pt-2 border-t border-neutral-100">
                        <div className="flex items-start gap-2.5 text-emerald-950">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                          <div>
                            <span className="text-[10px] font-black uppercase tracking-widest text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded-full border border-emerald-300">
                              Your Differentiated Manufacturing Fix
                            </span>
                            <p className="text-xs font-semibold text-neutral-800 mt-1 leading-relaxed">
                              {flaw.solutionBlueprint}
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Differentiation Angle Banner */}
              <div className="p-5 bg-neutral-900 text-white rounded-2xl border-2 border-neutral-900 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] space-y-2">
                <div className="text-xs font-black text-amber-400 uppercase tracking-widest flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4" /> Core Moat &amp; Differentiation Angle
                </div>
                <p className="text-xs text-neutral-300 leading-relaxed font-normal">
                  {niche.launchStrategy.differentiationAngle}
                </p>
              </div>
            </div>
          )}

          {/* TAB 2: LIVE FBA UNIT ECONOMICS & PROFIT SIMULATOR */}
          {activeTab === 'fba' && (
            <div className="space-y-6">
              
              {/* Interactive Sliders vs Results Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                
                {/* Sliders Panel */}
                <div className="lg:col-span-5 bg-white border-2 border-neutral-900 rounded-2xl p-5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-4">
                  <div className="flex items-center justify-between pb-2 border-b-2 border-neutral-900">
                    <h4 className="text-xs font-black uppercase tracking-widest text-neutral-900 flex items-center gap-1.5">
                      <Sliders className="w-4 h-4 text-amber-500" /> Unit Cost &amp; Price Controls
                    </h4>
                    <button 
                      onClick={() => {
                        setCustomPrice(niche.avgSellingPrice);
                        setCustomCogs(niche.unitEconomics.cogsFOB);
                        setCustomShipping(niche.unitEconomics.shippingDDP);
                        setCustomPpc(niche.unitEconomics.estimatedPpcCostPerSale);
                      }}
                      className="text-[10px] text-neutral-950 font-black uppercase tracking-wider bg-neutral-100 px-2 py-0.5 rounded border border-neutral-900 hover:bg-neutral-200"
                    >
                      Reset
                    </button>
                  </div>

                  {/* Selling Price */}
                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1">
                      <span className="text-neutral-700">Listing Retail Price:</span>
                      <span className="font-black text-neutral-900">${customPrice.toFixed(2)}</span>
                    </div>
                    <input 
                      type="range" 
                      min={10} 
                      max={120} 
                      step={0.5}
                      value={customPrice} 
                      onChange={(e) => setCustomPrice(Number(e.target.value))}
                      className="w-full accent-amber-500"
                    />
                  </div>

                  {/* Factory COGS */}
                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1">
                      <span className="text-neutral-700">Factory Sourcing Cost (FOB):</span>
                      <span className="font-black text-neutral-900">${customCogs.toFixed(2)}</span>
                    </div>
                    <input 
                      type="range" 
                      min={1} 
                      max={35} 
                      step={0.1}
                      value={customCogs} 
                      onChange={(e) => setCustomCogs(Number(e.target.value))}
                      className="w-full accent-amber-500"
                    />
                  </div>

                  {/* Freight Shipping */}
                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1">
                      <span className="text-neutral-700">Sea/Air DDP Shipping / Unit:</span>
                      <span className="font-black text-neutral-900">${customShipping.toFixed(2)}</span>
                    </div>
                    <input 
                      type="range" 
                      min={0.2} 
                      max={15} 
                      step={0.05}
                      value={customShipping} 
                      onChange={(e) => setCustomShipping(Number(e.target.value))}
                      className="w-full accent-amber-500"
                    />
                  </div>

                  {/* PPC Cost */}
                  <div>
                    <div className="flex justify-between text-xs font-semibold mb-1">
                      <span className="text-neutral-700">Blended PPC Ad Spend / Unit:</span>
                      <span className="font-black text-neutral-900">${customPpc.toFixed(2)}</span>
                    </div>
                    <input 
                      type="range" 
                      min={0} 
                      max={10} 
                      step={0.1}
                      value={customPpc} 
                      onChange={(e) => setCustomPpc(Number(e.target.value))}
                      className="w-full accent-amber-500"
                    />
                  </div>

                  {/* Monthly Sales Volume Slider */}
                  <div className="pt-3 border-t border-neutral-200">
                    <div className="flex justify-between text-xs font-semibold mb-1">
                      <span className="text-neutral-700">Target Monthly Unit Sales:</span>
                      <span className="font-black text-neutral-900">{monthlySalesUnits} units/mo</span>
                    </div>
                    <input 
                      type="range" 
                      min={50} 
                      max={2000} 
                      step={25}
                      value={monthlySalesUnits} 
                      onChange={(e) => setMonthlySalesUnits(Number(e.target.value))}
                      className="w-full accent-emerald-600"
                    />
                  </div>

                </div>

                {/* Live Profit Results Cards & Chart */}
                <div className="lg:col-span-7 space-y-4">
                  
                  {/* Big KPI summary cards */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3.5 bg-emerald-100 border-2 border-neutral-900 rounded-2xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                      <div className="text-[9px] font-black text-emerald-950 uppercase tracking-widest">Net Profit / Unit</div>
                      <div className="text-xl font-black text-emerald-950 mt-0.5">${netProfitUnit.toFixed(2)}</div>
                    </div>
                    <div className="p-3.5 bg-emerald-100 border-2 border-neutral-900 rounded-2xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                      <div className="text-[9px] font-black text-emerald-950 uppercase tracking-widest">Net Margin %</div>
                      <div className="text-xl font-black text-emerald-950 mt-0.5">{netMarginPct.toFixed(1)}%</div>
                    </div>
                    <div className="p-3.5 bg-white border-2 border-neutral-900 rounded-2xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                      <div className="text-[9px] font-black text-neutral-600 uppercase tracking-widest">Inventory ROI</div>
                      <div className="text-xl font-black text-neutral-950 mt-0.5">{roiPct.toFixed(0)}%</div>
                    </div>
                    <div className="p-3.5 bg-amber-100 border-2 border-neutral-900 rounded-2xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                      <div className="text-[9px] font-black text-amber-950 uppercase tracking-widest">Est. Monthly Profit</div>
                      <div className="text-xl font-black text-neutral-950 mt-0.5">${Math.round(totalMonthlyProfit).toLocaleString()}</div>
                    </div>
                  </div>

                  {/* Visual Cost Breakdown Donut Chart */}
                  <div className="bg-white border-2 border-neutral-900 rounded-2xl p-5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                    <div className="text-xs font-black uppercase tracking-widest text-neutral-900 mb-2">
                      Unit Economics Waterfall Breakdown (${customPrice.toFixed(2)} Retail)
                    </div>

                    <div className="h-48 w-full flex items-center justify-center">
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie
                            data={costBreakdownData}
                            cx="50%"
                            cy="50%"
                            innerRadius={50}
                            outerRadius={75}
                            paddingAngle={3}
                            dataKey="value"
                          >
                            {costBreakdownData.map((entry, index) => (
                              <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <RechartsTooltip formatter={(val: any) => [`$${Number(val).toFixed(2)}`, "Cost / Profit"]} />
                          <Legend 
                            layout="horizontal" 
                            verticalAlign="bottom" 
                            align="center" 
                            wrapperStyle={{ fontSize: "10px", fontWeight: "700" }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                    </div>

                    {/* First batch cashflow note */}
                    <div className="mt-3 p-3 rounded-xl bg-neutral-100 border border-neutral-300 flex items-center justify-between text-xs text-neutral-800">
                      <span className="font-medium">Capital Required for First Batch (500 units Landed):</span>
                      <strong className="text-neutral-950 font-black text-sm">${initialBatchCost.toLocaleString()}</strong>
                    </div>
                  </div>

                </div>

              </div>

            </div>
          )}

          {/* TAB 3: SOURCING & SUPPLIER BLUEPRINT */}
          {activeTab === 'sourcing' && (
            <div className="space-y-6">
              
              {onOpenAlibabaRfq && (
                <div className="p-4 bg-blue-50 border-2 border-neutral-900 rounded-2xl flex items-center justify-between shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">
                  <div>
                    <h4 className="text-xs font-black text-blue-950 uppercase tracking-tight">Need a formal Chinese RFQ & CBM shipping calculation?</h4>
                    <p className="text-xs text-blue-800">Generate bilingual English & Mandarin RFQ briefs, master carton physics, and Sea vs. Air DDP freight estimates.</p>
                  </div>
                  <button
                    onClick={() => onOpenAlibabaRfq({
                      productTitle: niche.title,
                      category: niche.category,
                      targetFobPrice: parseFloat(niche.sourcingSpecs.targetFobPrice.replace(/[^0-9.]/g, '')) || 5.5,
                      retailPrice: niche.avgSellingPrice,
                      materials: niche.sourcingSpecs.primaryMaterials
                    })}
                    className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] flex items-center gap-1.5 shrink-0 transition-all"
                  >
                    <Package className="w-3.5 h-3.5" />
                    <span>Open Alibaba RFQ Builder &rarr;</span>
                  </button>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="p-4 bg-emerald-50 border-2 border-neutral-900 rounded-2xl shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] space-y-1">
                  <div className="text-[9px] uppercase font-black tracking-widest text-emerald-900">Target Alibaba FOB Price</div>
                  <div className="text-lg font-black text-emerald-950">{niche.sourcingSpecs.targetFobPrice}</div>
                  <div className="text-[11px] text-neutral-600 font-medium">Based on 500-1000 unit order</div>
                </div>

                <div className="p-4 bg-white border-2 border-neutral-900 rounded-2xl shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] space-y-1">
                  <div className="text-[9px] uppercase font-black tracking-widest text-neutral-600">Suggested Initial MOQ</div>
                  <div className="text-lg font-black text-neutral-900">{niche.sourcingSpecs.suggestedMoq} units</div>
                  <div className="text-[11px] text-neutral-600 font-medium">Standard factory starting threshold</div>
                </div>

                <div className="p-4 bg-white border-2 border-neutral-900 rounded-2xl shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] space-y-1">
                  <div className="text-[9px] uppercase font-black tracking-widest text-neutral-600">Production Lead Time</div>
                  <div className="text-lg font-black text-neutral-900">{niche.sourcingSpecs.leadTimeDays} days</div>
                  <div className="text-[11px] text-neutral-600 font-medium">Excluding 25d sea freight</div>
                </div>
              </div>

              {/* Recommended Materials & Alibaba Search Queries */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                
                <div className="bg-white border-2 border-neutral-900 rounded-2xl p-5 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] space-y-3">
                  <h4 className="text-xs font-black uppercase tracking-widest text-neutral-900 flex items-center gap-1.5">
                    <Package className="w-4 h-4 text-amber-500" /> Recommended Materials
                  </h4>
                  <ul className="space-y-2 text-xs">
                    {niche.sourcingSpecs.primaryMaterials.map((mat, idx) => (
                      <li key={idx} className="flex items-center gap-2 text-neutral-800">
                        <span className="w-2 h-2 rounded-full bg-amber-400 border border-neutral-900" />
                        <span className="font-bold">{mat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="bg-white border-2 border-neutral-900 rounded-2xl p-5 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] space-y-3">
                  <h4 className="text-xs font-black uppercase tracking-widest text-neutral-900 flex items-center gap-1.5">
                    <Search className="w-4 h-4 text-blue-600" /> Alibaba / 1688 Search Keywords
                  </h4>
                  <div className="flex flex-wrap gap-1.5">
                    {niche.sourcingSpecs.supplierSearchKeywords.map((kw, idx) => (
                      <button
                        key={idx}
                        onClick={() => handleCopyText(kw, `kw-${idx}`)}
                        className="px-3 py-1.5 rounded-xl bg-neutral-100 hover:bg-amber-100 text-neutral-900 text-xs font-bold border border-neutral-900 flex items-center gap-1.5 transition-colors shadow-[1px_1px_0px_0px_rgba(0,0,0,1)]"
                        title="Click to copy search term"
                      >
                        <span>{kw}</span>
                        {copiedSection === `kw-${idx}` ? (
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-neutral-500" />
                        )}
                      </button>
                    ))}
                  </div>
                </div>

              </div>

              {/* Inspection & QC Checklist */}
              <div className="bg-white border-2 border-neutral-900 rounded-2xl p-5 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] space-y-3">
                <h4 className="text-xs font-black uppercase tracking-widest text-neutral-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" /> Pre-Shipment Inspection (QC) Protocol
                </h4>
                <div className="grid gap-2">
                  {niche.sourcingSpecs.qualityChecklist.map((item, idx) => (
                    <div key={idx} className="flex items-start gap-2.5 text-xs text-neutral-800 p-3 rounded-xl bg-neutral-50 border border-neutral-200">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span className="font-medium">{item}</span>
                    </div>
                  ))}
                </div>
              </div>

            </div>
          )}

          {/* TAB 4: HIGH-INTENT KEYWORDS & PPC */}
          {activeTab === 'keywords' && (
            <div className="space-y-6">
              
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-black uppercase tracking-widest text-neutral-900">
                    High-Intent Keyword Cluster
                  </h4>
                  <p className="text-xs text-neutral-600 font-medium">
                    Target these exact search terms for Day 1 PPC launch campaigns and backend search terms.
                  </p>
                </div>

                <button
                  onClick={() => {
                    const allKw = niche.topKeywords.map(k => k.keyword).join(", ");
                    handleCopyText(allKw, "all-keywords");
                  }}
                  className="px-3.5 py-2 rounded-xl bg-neutral-900 hover:bg-neutral-800 text-white text-xs font-black uppercase tracking-wide border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] flex items-center gap-1.5 transition-all"
                >
                  {copiedSection === "all-keywords" ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Copied All!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Keyword List</span>
                    </>
                  )}
                </button>
              </div>

              {/* Keyword Table */}
              <div className="bg-white border-2 border-neutral-900 rounded-2xl overflow-hidden shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                <table className="w-full text-left text-xs">
                  <thead className="bg-neutral-100 border-b-2 border-neutral-900 text-neutral-900 uppercase text-[9px] font-black tracking-wider">
                    <tr>
                      <th className="py-3.5 px-4">Keyword Query</th>
                      <th className="py-3.5 px-4 text-right">Monthly Search Volume</th>
                      <th className="py-3.5 px-4 text-right">Est. CPC Bid</th>
                      <th className="py-3.5 px-4 text-center">PPC Competition</th>
                      <th className="py-3.5 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200">
                    {niche.topKeywords.map((item, idx) => (
                      <tr key={idx} className="hover:bg-neutral-50 transition-colors">
                        <td className="py-3 px-4 font-bold text-neutral-900">{item.keyword}</td>
                        <td className="py-3 px-4 text-right font-black text-neutral-900">{item.searchVolume.toLocaleString()}</td>
                        <td className="py-3 px-4 text-right font-semibold text-neutral-700">${item.cpcBid.toFixed(2)}</td>
                        <td className="py-3 px-4 text-center">
                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black border border-neutral-900 ${
                            item.competitionRating === 'Very Low' || item.competitionRating === 'Low'
                              ? 'bg-emerald-300 text-neutral-950'
                              : 'bg-amber-300 text-neutral-950'
                          }`}>
                            {item.competitionRating}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => handleCopyText(item.keyword, `kw-row-${idx}`)}
                            className="p-1.5 rounded-lg hover:bg-neutral-200 text-neutral-600 hover:text-neutral-900 border border-neutral-300"
                            title="Copy single keyword"
                          >
                            {copiedSection === `kw-row-${idx}` ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

            </div>
          )}

          {/* TAB 5: LISTING COPY & LAUNCH STRATEGY */}
          {activeTab === 'listing' && (
            <div className="space-y-6">
              
              {onOpenListingOptimizer && (
                <div className="p-4 bg-amber-50 border-2 border-neutral-900 rounded-2xl flex items-center justify-between shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">
                  <div>
                    <h4 className="text-xs font-black text-amber-950 uppercase tracking-tight">Need a production-ready Amazon Listing with 249-Byte Backend Terms?</h4>
                    <p className="text-xs text-amber-900">Generate 5 benefit-driven bullets targeting competitor weaknesses, mobile-optimized titles, and strict UTF-8 search terms.</p>
                  </div>
                  <button
                    onClick={() => onOpenListingOptimizer({
                      productTitle: niche.title,
                      coreKeyword: niche.title,
                      category: niche.category,
                      gapKeywords: niche.topKeywords.map(k => k.keyword),
                      competitorWeaknesses: niche.reviewFlaws.map(f => f.flaw),
                      materials: niche.sourcingSpecs.primaryMaterials
                    })}
                    className="px-4 py-2 bg-neutral-900 hover:bg-neutral-800 text-white rounded-xl text-xs font-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] flex items-center gap-1.5 shrink-0 transition-all"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                    <span>Launch AI Listing Optimizer &rarr;</span>
                  </button>
                </div>
              )}

              {/* Title Section */}
              <div className="bg-white border-2 border-neutral-900 rounded-2xl p-5 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] space-y-2">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-widest text-neutral-900">
                    Optimized Amazon Listing Title (SEO &amp; High CTR)
                  </h4>
                  <button
                    onClick={() => handleCopyText(niche.launchStrategy.optimizedTitle, "title")}
                    className="text-xs text-neutral-800 hover:text-neutral-950 font-bold flex items-center gap-1 bg-neutral-100 px-2 py-0.5 rounded border border-neutral-900"
                  >
                    {copiedSection === "title" ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-600">Copied!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Title</span>
                      </>
                    )}
                  </button>
                </div>
                <div className="p-3.5 rounded-xl bg-neutral-50 font-bold text-xs text-neutral-900 leading-relaxed border border-neutral-300">
                  {niche.launchStrategy.optimizedTitle}
                </div>
              </div>

              {/* 5 Core Bullet Points */}
              <div className="bg-white border-2 border-neutral-900 rounded-2xl p-5 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-widest text-neutral-900">
                    5 Conversion-Driven Bullet Points
                  </h4>
                  <button
                    onClick={() => {
                      const allBullets = niche.launchStrategy.bulletPoints.join("\n\n");
                      handleCopyText(allBullets, "all-bullets");
                    }}
                    className="text-xs text-neutral-800 hover:text-neutral-950 font-bold flex items-center gap-1 bg-neutral-100 px-2 py-0.5 rounded border border-neutral-900"
                  >
                    {copiedSection === "all-bullets" ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        <span className="text-emerald-600">Copied All!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy All Bullets</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="space-y-2">
                  {niche.launchStrategy.bulletPoints.map((bullet, idx) => (
                    <div key={idx} className="p-3 rounded-xl bg-neutral-50 text-xs text-neutral-800 leading-relaxed border border-neutral-200 flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-neutral-900 text-white text-[10px] font-black flex items-center justify-center shrink-0 mt-0.5">
                        {idx + 1}
                      </span>
                      <span className="font-medium">{bullet}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Initial Review Target & Velocity */}
              <div className="p-5 bg-amber-100 border-2 border-neutral-900 rounded-2xl shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex items-center justify-between text-xs">
                <div>
                  <span className="font-black text-neutral-950 block text-sm uppercase tracking-tight">Amazon Vine &amp; Early Review Velocity Goal</span>
                  <span className="text-neutral-800 font-medium">Target {niche.launchStrategy.initialReviewTarget} verified 5-star reviews in first 30 days to trigger organic algorithm rank.</span>
                </div>
                <div className="px-3.5 py-2 rounded-xl bg-amber-400 font-black text-neutral-950 border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                  {niche.launchStrategy.initialReviewTarget} Reviews Target
                </div>
              </div>

            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="p-4 px-6 bg-white dark:bg-slate-900 border-t-2 border-neutral-900 dark:border-slate-800 flex items-center justify-between gap-4 shrink-0">
          <div className="text-xs text-neutral-600 dark:text-slate-400 font-semibold">
            Opportunity Score: <strong className="text-neutral-900 dark:text-white font-black">{niche.opportunityScore}/100</strong> • Gap Type: <strong className="text-neutral-900 dark:text-white font-black">{niche.gapType}</strong>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-neutral-700 dark:text-slate-300 hover:text-neutral-950 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-slate-800 rounded-xl transition-colors min-h-[44px]"
            >
              Close Dossier
            </button>
            <button
              onClick={(e) => {
                onToggleBookmark(niche.id, e);
              }}
              className={`px-4 py-2 text-xs font-black uppercase tracking-wide rounded-xl border-2 border-neutral-900 dark:border-slate-700 transition-all flex items-center gap-1.5 min-h-[44px] ${
                isBookmarked 
                  ? "bg-neutral-900 text-white hover:bg-neutral-800 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
                  : "bg-amber-400 hover:bg-amber-300 text-neutral-950 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isBookmarked ? "fill-white" : ""}`} />
              <span>{isBookmarked ? "Saved in Watchlist" : "Save Niche Opportunity"}</span>
            </button>
          </div>
        </div>

      </div>

      {/* Evidence Ledger Modal */}
      <EvidenceLedgerModal
        item={niche}
        isOpen={isEvidenceLedgerOpen}
        onClose={() => setIsEvidenceLedgerOpen(false)}
      />
    </div>
  );
};
