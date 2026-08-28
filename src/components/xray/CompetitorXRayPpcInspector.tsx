import React, { useState, useMemo } from 'react';
import { 
  DollarSign, 
  TrendingUp, 
  BarChart3, 
  Search, 
  Download, 
  Layers, 
  ShieldAlert, 
  Info, 
  Percent, 
  Sparkles, 
  Sliders, 
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Package,
  Clock,
  Eye,
  CheckCircle2,
  AlertTriangle
} from 'lucide-react';
import { 
  generateCompetitorXRayAnalysis, 
  CATEGORY_BSR_DECAY_PARAMS 
} from '../../services/xrayIntelligence';
import { calculatePPCIntelligence } from '../../services/ppcIntelligence';
import { calculatePricingElasticity } from '../../services/pricingElasticity';
import { generatePpcCampaignAllocation } from '../../services/revenueFunnelEngine';
import { CompetitorXRayItem } from '../../types/xray.types';

interface CompetitorXRayPpcInspectorProps {
  initialKeyword?: string;
  initialCategory?: string;
  onOpenCalculatorWithPrice?: (keyword: string, price: number) => void;
  onBookmarkKeyword?: (keyword: string, price: number, score: number) => void;
}

export const CompetitorXRayPpcInspector: React.FC<CompetitorXRayPpcInspectorProps> = ({
  initialKeyword = 'bamboo matcha whisk',
  initialCategory = 'Home & Kitchen',
  onOpenCalculatorWithPrice,
  onBookmarkKeyword
}) => {
  const [keywordInput, setKeywordInput] = useState(initialKeyword);
  const [selectedCategory, setSelectedCategory] = useState(initialCategory);
  const [targetPrice, setTargetPrice] = useState<number>(29.99);
  const [activeSubTab, setActiveSubTab] = useState<'xray' | 'ppc' | 'pricing'>('xray');
  const [sortField, setSortField] = useState<keyof CompetitorXRayItem>('estimatedMonthlyRevenue');
  const [sortAsc, setSortAsc] = useState<boolean>(false);
  const [selectedAsin, setSelectedAsin] = useState<CompetitorXRayItem | null>(null);
  const [showFormulaModal, setShowFormulaModal] = useState<boolean>(false);
  const [customCvr, setCustomCvr] = useState<number>(12); // 12% conversion rate
  const [customMargin, setCustomMargin] = useState<number>(32); // 32% margin

  // Generate X-Ray Analysis
  const xrayData = useMemo(() => {
    return generateCompetitorXRayAnalysis(keywordInput, selectedCategory, targetPrice);
  }, [keywordInput, selectedCategory, targetPrice]);

  // Extract ASINs with high 1-star ratios or asset gaps for ASIN Targeting campaign
  const defectAsins = useMemo(() => {
    return xrayData.items
      .filter(item => item.rating <= 4.1 || item.assetGaps.length > 0)
      .map(item => item.asin);
  }, [xrayData.items]);

  // Generate PPC Intelligence & Segmented Campaign Allocations
  const ppcData = useMemo(() => {
    return calculatePPCIntelligence(
      keywordInput,
      xrayData.totalEstMonthlySalesUnits,
      xrayData.avgSellingPrice,
      customMargin,
      xrayData.avgReviews,
      xrayData.avgRating,
      selectedCategory
    );
  }, [keywordInput, xrayData, customMargin, selectedCategory]);

  const campaignAllocation = useMemo(() => {
    const landedCostEst = Math.round(targetPrice * (1 - customMargin / 100) * 0.4 * 100) / 100;
    const amazonFeesEst = Math.round(targetPrice * 0.15 * 100) / 100 + 4.50;
    const returnEst = Math.round(targetPrice * 0.03 * 100) / 100;
    return generatePpcCampaignAllocation(
      targetPrice,
      landedCostEst,
      amazonFeesEst,
      returnEst,
      ppcData.suggestedExactBid,
      20.0,
      defectAsins
    );
  }, [targetPrice, customMargin, ppcData.suggestedExactBid, defectAsins]);

  // Generate Pricing Elasticity
  const pricingData = useMemo(() => {
    return calculatePricingElasticity(
      targetPrice,
      selectedCategory,
      Math.round(targetPrice * 0.20 * 100) / 100,
      1.3,
      { length: 8.5, width: 5.5, height: 2.2 },
      Math.round(xrayData.totalEstMonthlySalesUnits / 30 / 10)
    );
  }, [targetPrice, selectedCategory, xrayData]);

  // Sorted items
  const sortedItems = useMemo(() => {
    return [...xrayData.items].sort((a, b) => {
      const aVal = a[sortField];
      const bVal = b[sortField];
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return sortAsc ? aVal - bVal : bVal - aVal;
      }
      return sortAsc 
        ? String(aVal).localeCompare(String(bVal))
        : String(bVal).localeCompare(String(aVal));
    });
  }, [xrayData.items, sortField, sortAsc]);

  const handleSort = (field: keyof CompetitorXRayItem) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(false);
    }
  };

  // Export to CSV
  const handleExportCSV = () => {
    const headers = [
      'ASIN', 'Brand', 'Title', 'Price ($)', 'BSR', 'Est. Daily Units', 
      'Est. Monthly Revenue ($)', 'Reviews', 'Review Velocity (/wk)', 'Rating', 
      'Size Tier', 'FBA Total Fee ($)', 'Net Margin (%)'
    ];
    const rows = sortedItems.map(item => [
      item.asin,
      `"${item.brand}"`,
      `"${item.title.replace(/"/g, '""')}"`,
      item.price.toFixed(2),
      item.bsr,
      item.estimatedDailySalesUnits,
      item.estimatedMonthlyRevenue,
      item.reviewCount,
      item.reviewVelocityWeekly,
      item.rating,
      `"${item.sizeTier}"`,
      item.fbaFees.totalFbaFee.toFixed(2),
      `${item.netProfitMargin}%`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `Amazon_XRay_${keywordInput.replace(/\s+/g, '_')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Top Search & Filter Bar */}
      <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-5 sm:p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="w-full lg:w-auto flex-1">
            <label className="block text-xs font-black uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1.5 flex items-center gap-1.5">
              <Search className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              Target Keyword or Competitor ASIN Niche
            </label>
            <div className="relative">
              <input
                type="text"
                value={keywordInput}
                onChange={(e) => setKeywordInput(e.target.value)}
                placeholder="e.g. bamboo matcha whisk, silicone cable organizer, pickleball bag..."
                className="w-full bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-2xl px-4 py-3 text-sm font-bold text-neutral-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-slate-950 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
              />
            </div>
          </div>

          <div className="w-full sm:w-auto flex flex-wrap items-center gap-3">
            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1.5">
                Category
              </label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-2xl px-3.5 py-3 text-xs font-black text-neutral-900 dark:text-slate-100 focus:outline-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none cursor-pointer"
              >
                {Object.keys(CATEGORY_BSR_DECAY_PARAMS).map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-black uppercase tracking-wider text-neutral-600 dark:text-slate-400 mb-1.5">
                Target Selling Price ($)
              </label>
              <input
                type="number"
                step="0.50"
                min="5"
                max="500"
                value={targetPrice}
                onChange={(e) => setTargetPrice(parseFloat(e.target.value) || 29.99)}
                className="w-28 bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-2xl px-3.5 py-3 text-xs font-black text-neutral-900 dark:text-slate-100 focus:outline-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
              />
            </div>

            <div className="self-end">
              <button
                onClick={handleExportCSV}
                className="px-4 py-3 bg-neutral-900 dark:bg-slate-800 hover:bg-neutral-800 dark:hover:bg-slate-700 text-white rounded-2xl text-xs font-black uppercase tracking-tight flex items-center gap-2 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none active:translate-x-0.5 active:translate-y-0.5 transition-all"
              >
                <Download className="w-3.5 h-3.5 text-amber-400" />
                <span>Export CSV</span>
              </button>
            </div>
          </div>
        </div>

      </div>

      {/* Top Metric Bento HUD */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {/* Card 1: Total Niche Monthly Revenue */}
        <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none relative overflow-hidden">
          <div className="flex items-center justify-between">
            <span className="text-xs font-black uppercase tracking-wider text-neutral-500 dark:text-slate-400">
              Est. Monthly Revenue
            </span>
            <button 
              onClick={() => setShowFormulaModal(true)}
              className="p-1 rounded-lg hover:bg-neutral-100 dark:hover:bg-slate-800 text-neutral-400 dark:text-slate-500 hover:text-neutral-900 dark:hover:text-slate-200 transition-colors"
              title="View BSR Power-Law Decay Math"
            >
              <Info className="w-4 h-4" />
            </button>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-neutral-950 dark:text-slate-100 mt-2">
            ${xrayData.totalEstMonthlyRevenue.toLocaleString()}
          </div>
          <div className="text-xs font-bold text-neutral-600 dark:text-slate-400 mt-1 flex items-center gap-1.5">
            <span className="text-emerald-600 dark:text-emerald-400 font-black">~{xrayData.totalEstMonthlySalesUnits.toLocaleString()}</span> units/mo across Top 10
          </div>
        </div>

        {/* Card 2: Average Price & Unit Velocity */}
        <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
          <span className="text-xs font-black uppercase tracking-wider text-neutral-500 dark:text-slate-400">
            Avg Selling Price
          </span>
          <div className="text-2xl sm:text-3xl font-black text-indigo-600 dark:text-indigo-400 mt-2">
            ${xrayData.avgSellingPrice.toFixed(2)}
          </div>
          <div className="text-xs font-bold text-neutral-600 dark:text-slate-400 mt-1">
            Avg BSR: <span className="font-black text-neutral-900 dark:text-slate-200">#{xrayData.avgBSR.toLocaleString()}</span>
          </div>
        </div>

        {/* Card 3: Review Barrier & Velocity */}
        <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
          <span className="text-xs font-black uppercase tracking-wider text-neutral-500 dark:text-slate-400">
            Review Barrier
          </span>
          <div className="text-2xl sm:text-3xl font-black text-neutral-950 dark:text-slate-100 mt-2">
            {xrayData.avgReviews.toLocaleString()}
            <span className="text-xs font-bold text-neutral-500 dark:text-slate-400 ml-1.5">({xrayData.avgRating}★)</span>
          </div>
          <div className="text-xs font-bold text-neutral-600 dark:text-slate-400 mt-1 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
            <span>Velocity: <strong>+{xrayData.avgReviewVelocityWeekly}/wk</strong></span>
          </div>
        </div>

        {/* Card 4: Organic vs Sponsored SERP Slot Density */}
        <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
          <span className="text-xs font-black uppercase tracking-wider text-neutral-500 dark:text-slate-400">
            SERP Slot Density
          </span>
          <div className="text-2xl sm:text-3xl font-black text-neutral-950 dark:text-slate-100 mt-2 flex items-baseline gap-2">
            <span className="text-emerald-600 dark:text-emerald-400">{xrayData.serpSlotDensity.organicRatioPct}%</span>
            <span className="text-xs font-bold text-neutral-400 dark:text-slate-500">Organic</span>
          </div>
          <div className="text-xs font-bold text-neutral-600 dark:text-slate-400 mt-1 flex items-center gap-2">
            <span>{xrayData.serpSlotDensity.organicCount} Organic</span>
            <span>•</span>
            <span className="text-amber-600 dark:text-amber-400">{xrayData.serpSlotDensity.sponsoredCount} Sponsored</span>
          </div>
        </div>

        {/* Card 5: Listing Asset Gaps */}
        <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
          <span className="text-xs font-black uppercase tracking-wider text-neutral-500 dark:text-slate-400">
            Competitor Asset Gaps
          </span>
          <div className="text-2xl sm:text-3xl font-black text-amber-600 dark:text-amber-400 mt-2">
            {xrayData.assetGapSummary.missingVideoPct}%
          </div>
          <div className="text-[11px] font-bold text-neutral-600 dark:text-slate-400 mt-1 space-y-0.5">
            <div>Missing Video: <strong>{xrayData.assetGapSummary.missingVideoPct}%</strong></div>
            <div>&lt;6 Images: <strong>{xrayData.assetGapSummary.lessThan6ImagesPct}%</strong> | No A+: <strong>{xrayData.assetGapSummary.missingAplusPct}%</strong></div>
          </div>
        </div>
      </div>

      {/* Sub-View Navigation Tabs */}
      <div className="flex items-center gap-2 border-b-2 border-neutral-900 pb-2">
        <button
          onClick={() => setActiveSubTab('xray')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black transition-all ${
            activeSubTab === 'xray'
              ? 'bg-neutral-900 text-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]'
              : 'bg-white text-neutral-700 hover:bg-neutral-100 border-2 border-neutral-900'
          }`}
        >
          <Layers className="w-4 h-4 text-amber-400" />
          <span>Competitor X-Ray & Revenue Velocity</span>
        </button>

        <button
          onClick={() => setActiveSubTab('ppc')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black transition-all ${
            activeSubTab === 'ppc'
              ? 'bg-indigo-600 text-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]'
              : 'bg-white text-neutral-700 hover:bg-neutral-100 border-2 border-neutral-900'
          }`}
        >
          <BarChart3 className="w-4 h-4 text-amber-300" />
          <span>PPC Intelligence & Bid Matrix</span>
        </button>

        <button
          onClick={() => setActiveSubTab('pricing')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-black transition-all ${
            activeSubTab === 'pricing'
              ? 'bg-emerald-600 text-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]'
              : 'bg-white text-neutral-700 hover:bg-neutral-100 border-2 border-neutral-900'
          }`}
        >
          <DollarSign className="w-4 h-4 text-emerald-300" />
          <span>Pricing Elasticity & Minimum Viable Price</span>
        </button>
      </div>

      {/* TAB 1: COMPETITOR X-RAY TABLE & REVENUE VELOCITY */}
      {activeSubTab === 'xray' && (
        <div className="bg-white border-2 border-neutral-900 rounded-3xl p-5 sm:p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-black text-neutral-950 flex items-center gap-2">
                <span>Top 10 ASIN Competitor X-Ray</span>
                <span className="px-2.5 py-0.5 bg-neutral-100 text-neutral-800 rounded-full text-xs font-bold border border-neutral-900">
                  {sortedItems.length} Products
                </span>
              </h3>
              <p className="text-xs font-bold text-neutral-500 mt-0.5">
                Calculated using category log-decay BSR power-law curves & dimensional FBA size tier formulas.
              </p>
            </div>

            <div className="text-xs font-black bg-amber-100 text-amber-950 border border-amber-900 px-3 py-1.5 rounded-xl flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-700" />
              <span>Formula: {xrayData.bsrFormulaDescription}</span>
            </div>
          </div>

          {/* Table */}
          <div className="overflow-x-auto border-2 border-neutral-900 rounded-2xl">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-neutral-100 border-b-2 border-neutral-900 font-black text-neutral-900 select-none">
                  <th className="py-3 px-3">#</th>
                  <th className="py-3 px-3">ASIN / Brand</th>
                  <th className="py-3 px-3">Product Title</th>
                  <th className="py-3 px-3">Slot Type</th>
                  <th className="py-3 px-3 cursor-pointer hover:bg-neutral-200" onClick={() => handleSort('price')}>
                    <div className="flex items-center gap-1">Price {sortField === 'price' && (sortAsc ? <ChevronUp className="w-3 h-3"/> : <ChevronDown className="w-3 h-3"/>)}</div>
                  </th>
                  <th className="py-3 px-3 cursor-pointer hover:bg-neutral-200" onClick={() => handleSort('bsr')}>
                    <div className="flex items-center gap-1">BSR {sortField === 'bsr' && (sortAsc ? <ChevronUp className="w-3 h-3"/> : <ChevronDown className="w-3 h-3"/>)}</div>
                  </th>
                  <th className="py-3 px-3 cursor-pointer hover:bg-neutral-200" onClick={() => handleSort('estimatedDailySalesUnits')}>
                    <div className="flex items-center gap-1">Daily Units {sortField === 'estimatedDailySalesUnits' && (sortAsc ? <ChevronUp className="w-3 h-3"/> : <ChevronDown className="w-3 h-3"/>)}</div>
                  </th>
                  <th className="py-3 px-3 cursor-pointer hover:bg-neutral-200" onClick={() => handleSort('estimatedMonthlyRevenue')}>
                    <div className="flex items-center gap-1">Monthly Rev {sortField === 'estimatedMonthlyRevenue' && (sortAsc ? <ChevronUp className="w-3 h-3"/> : <ChevronDown className="w-3 h-3"/>)}</div>
                  </th>
                  <th className="py-3 px-3 cursor-pointer hover:bg-neutral-200" onClick={() => handleSort('reviewCount')}>
                    <div className="flex items-center gap-1">Reviews {sortField === 'reviewCount' && (sortAsc ? <ChevronUp className="w-3 h-3"/> : <ChevronDown className="w-3 h-3"/>)}</div>
                  </th>
                  <th className="py-3 px-3">Listing Asset Telemetry</th>
                  <th className="py-3 px-3">FBA Fee</th>
                  <th className="py-3 px-3">Margin</th>
                  <th className="py-3 px-3 text-center">Inspect</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 font-bold text-neutral-800">
                {sortedItems.map((item, idx) => (
                  <tr 
                    key={item.asin} 
                    className={`hover:bg-indigo-50/50 transition-colors ${
                      selectedAsin?.asin === item.asin ? 'bg-indigo-50 border-l-4 border-indigo-600' : ''
                    }`}
                  >
                    <td className="py-3 px-3 text-neutral-400 font-black">{idx + 1}</td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="font-mono text-neutral-900 font-black">{item.asin}</div>
                      <div className="text-[10px] text-neutral-500 uppercase">{item.brand}</div>
                    </td>
                    <td className="py-3 px-3 max-w-xs truncate" title={item.title}>
                      <span className="font-semibold text-neutral-900">{item.title}</span>
                      <div className="text-[10px] text-neutral-500 flex items-center gap-2 mt-0.5">
                        <span>{item.sizeTier}</span>
                        <span>•</span>
                        <span>{item.weightLbs} lbs</span>
                        <span>•</span>
                        <span>LQS: {item.listingQualityScore}/10</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {item.isSponsored ? (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-amber-100 text-amber-900 border border-amber-300">
                          Sponsored
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-slate-100 text-slate-800 border border-slate-300">
                          Organic
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap font-black text-neutral-950">
                      ${item.price.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap font-mono text-neutral-700">
                      #{item.bsr.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-emerald-700 font-black">
                      {item.estimatedDailySalesUnits} <span className="text-[10px] font-normal text-neutral-500">/day</span>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap font-black text-neutral-950">
                      ${item.estimatedMonthlyRevenue.toLocaleString()}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div>{item.reviewCount.toLocaleString()}</div>
                      <div className="text-[10px] text-amber-700 font-bold">{item.rating} ★ (+{item.reviewVelocityWeekly}/wk)</div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <div className="flex flex-wrap gap-1 max-w-[180px]">
                        {item.assetGaps.length > 0 ? (
                          item.assetGaps.map((gap) => (
                            <span key={gap} className="px-1.5 py-0.5 bg-rose-100 text-rose-900 rounded text-[9px] font-black border border-rose-300">
                              {gap}
                            </span>
                          ))
                        ) : (
                          <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-900 rounded text-[9px] font-black border border-emerald-300">
                            Fully Optimized
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-neutral-700">
                      ${item.fbaFees.totalFbaFee.toFixed(2)}
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className={`px-2 py-0.5 rounded-md text-[11px] font-black ${
                        item.netProfitMargin >= 30 ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'
                      }`}>
                        {item.netProfitMargin}%
                      </span>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap text-center">
                      <button
                        onClick={() => setSelectedAsin(selectedAsin?.asin === item.asin ? null : item)}
                        className="px-2.5 py-1 rounded-xl bg-neutral-100 hover:bg-neutral-200 border border-neutral-900 text-neutral-900 font-bold text-[11px] shadow-[1px_1px_0px_0px_rgba(0,0,0,1)]"
                      >
                        {selectedAsin?.asin === item.asin ? 'Close' : 'Details'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Selected ASIN Detail Drawer */}
          {selectedAsin && (
            <div className="p-5 bg-neutral-50 border-2 border-neutral-900 rounded-2xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] space-y-3 animate-in fade-in">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Package className="w-4 h-4 text-indigo-600" />
                  <h4 className="font-black text-sm text-neutral-950">
                    ASIN Financial & Fee Breakdown: <span className="font-mono text-indigo-700">{selectedAsin.asin}</span>
                  </h4>
                </div>
                <button
                  onClick={() => onOpenCalculatorWithPrice?.(keywordInput, selectedAsin.price)}
                  className="px-3 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black flex items-center gap-1 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)]"
                >
                  <DollarSign className="w-3.5 h-3.5" />
                  <span>Open in FBA Calculator</span>
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="bg-white p-3 rounded-xl border border-neutral-300">
                  <div className="text-neutral-500 font-bold">Referral Fee (15%)</div>
                  <div className="text-sm font-black text-neutral-900 mt-1">${selectedAsin.fbaFees.referralFee.toFixed(2)}</div>
                </div>
                <div className="bg-white p-3 rounded-xl border border-neutral-300">
                  <div className="text-neutral-500 font-bold">Pick & Pack ({selectedAsin.sizeTier})</div>
                  <div className="text-sm font-black text-neutral-900 mt-1">${selectedAsin.fbaFees.pickAndPackFee.toFixed(2)}</div>
                </div>
                <div className="bg-white p-3 rounded-xl border border-neutral-300">
                  <div className="text-neutral-500 font-bold">Monthly Storage (Jan-Sep)</div>
                  <div className="text-sm font-black text-neutral-900 mt-1">${selectedAsin.fbaFees.monthlyStorageFeeNormal.toFixed(2)} /unit</div>
                </div>
                <div className="bg-white p-3 rounded-xl border border-neutral-300">
                  <div className="text-neutral-500 font-bold">Q4 Holiday Storage (Oct-Dec)</div>
                  <div className="text-sm font-black text-amber-700 mt-1">${selectedAsin.fbaFees.monthlyStorageFeeQ4.toFixed(2)} /unit</div>
                </div>
              </div>

              <div className="bg-amber-50 dark:bg-slate-800 p-3 rounded-xl border border-amber-200 dark:border-slate-700 text-xs font-medium space-y-1">
                <div className="font-black text-amber-950 dark:text-amber-300 uppercase tracking-tight flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Competitor Listing Asset Telemetry & Audit Gaps:</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
                  <div>Images: <strong>{selectedAsin.imagesCount}</strong> {selectedAsin.imagesCount < 6 ? '⚠️ (<6 Images)' : '✅'}</div>
                  <div>Video: <strong>{selectedAsin.hasVideo ? 'Present ✅' : 'Missing ⚠️'}</strong></div>
                  <div>A+ Content: <strong>{selectedAsin.hasAplusContent ? 'Present ✅' : 'Missing ⚠️'}</strong></div>
                  <div>Bullet Points: <strong>{selectedAsin.bulletPointsCount}</strong> {selectedAsin.hasShortBullets ? '⚠️ (Short/Incomplete)' : '✅'}</div>
                </div>
              </div>

              <div className="text-xs text-neutral-600 font-medium">
                Dimensions: <strong>{selectedAsin.dimensionsInches.length}&quot; × {selectedAsin.dimensionsInches.width}&quot; × {selectedAsin.dimensionsInches.height}&quot;</strong> | Weight: <strong>{selectedAsin.weightLbs} lbs</strong> | Inbound Freight Est: <strong>${selectedAsin.fbaFees.inboundShippingEst.toFixed(2)}</strong>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: PPC INTELLIGENCE & BID MATRIX */}
      {activeSubTab === 'ppc' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left Column: Keyword Difficulty Index (KDI) */}
            <div className="bg-white border-2 border-neutral-900 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-4">
              <div>
                <span className="text-xs font-black uppercase tracking-wider text-neutral-500">
                  Keyword Difficulty Index (KDI)
                </span>
                <div className="flex items-baseline gap-3 mt-2">
                  <div className="text-4xl font-black text-neutral-950">
                    {ppcData.keywordDifficultyScore}
                    <span className="text-lg font-bold text-neutral-400">/100</span>
                  </div>
                  <span className={`px-2.5 py-1 rounded-xl text-xs font-black uppercase tracking-tight border ${
                    ppcData.keywordDifficultyScore < 30 ? 'bg-emerald-100 text-emerald-950 border-emerald-900' :
                    ppcData.keywordDifficultyScore <= 55 ? 'bg-amber-100 text-amber-950 border-amber-900' :
                    'bg-rose-100 text-rose-950 border-rose-900'
                  }`}>
                    {ppcData.difficultyTier}
                  </span>
                </div>
              </div>

              <div className="w-full bg-neutral-100 h-3 rounded-full overflow-hidden border border-neutral-900">
                <div
                  className={`h-full transition-all duration-500 ${
                    ppcData.keywordDifficultyScore < 30 ? 'bg-emerald-500' :
                    ppcData.keywordDifficultyScore <= 55 ? 'bg-amber-500' :
                    'bg-rose-500'
                  }`}
                  style={{ width: `${ppcData.keywordDifficultyScore}%` }}
                />
              </div>

              <div className="text-xs font-bold text-neutral-600 space-y-1.5 pt-2 border-t border-neutral-200">
                <div className="flex justify-between">
                  <span>Competing ASINs:</span>
                  <span className="font-black text-neutral-900">{ppcData.competingAsinsCount.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Estimated ABA Rank:</span>
                  <span className="font-black text-neutral-900 font-mono">SFR #{ppcData.estimatedSFR.toLocaleString()}</span>
                </div>
                <div className="flex justify-between">
                  <span>Estimated Monthly Search Volume:</span>
                  <span className="font-black text-neutral-900">{ppcData.searchVolume.toLocaleString()}</span>
                </div>
              </div>

              <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-300 text-xs font-medium text-neutral-700">
                💡 <strong>KDI Formula:</strong> Weighted composite of 35% Competing ASINs density + 35% Top 10 Review Barrier + 30% Rating Dominance.
              </div>
            </div>

            {/* Middle Column: 54-Week Bid Brackets & Match Types */}
            <div className="bg-white border-2 border-neutral-900 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-4">
              <span className="text-xs font-black uppercase tracking-wider text-neutral-500">
                Amazon Ads Suggested CPC Brackets
              </span>

              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="bg-neutral-50 p-3 rounded-2xl border border-neutral-300">
                  <div className="text-[11px] font-black uppercase text-neutral-500">Broad Match</div>
                  <div className="text-lg font-black text-neutral-900 mt-1">${ppcData.broadBid.toFixed(2)}</div>
                </div>
                <div className="bg-indigo-50 p-3 rounded-2xl border-2 border-indigo-900">
                  <div className="text-[11px] font-black uppercase text-indigo-900">Exact Match</div>
                  <div className="text-lg font-black text-indigo-950 mt-1">${ppcData.suggestedExactBid.toFixed(2)}</div>
                </div>
                <div className="bg-neutral-50 p-3 rounded-2xl border border-neutral-300">
                  <div className="text-[11px] font-black uppercase text-neutral-500">Phrase Match</div>
                  <div className="text-lg font-black text-neutral-900 mt-1">${ppcData.phraseBid.toFixed(2)}</div>
                </div>
              </div>

              {/* Top of Search Placement Range */}
              <div className="space-y-2 pt-2 border-t border-neutral-200">
                <div className="flex justify-between text-xs font-bold text-neutral-700">
                  <span>Top of Search (First Page) 54-Wk Range:</span>
                  <span className="font-black text-indigo-700">${ppcData.minTopSearchBid.toFixed(2)} – ${ppcData.maxTopSearchBid.toFixed(2)}</span>
                </div>
                <div className="relative pt-1">
                  <div className="flex h-2 bg-neutral-200 rounded-full overflow-hidden border border-neutral-800">
                    <div className="w-1/4 bg-neutral-300"></div>
                    <div className="w-1/2 bg-indigo-600"></div>
                    <div className="w-1/4 bg-rose-400"></div>
                  </div>
                  <div className="flex justify-between text-[10px] font-bold text-neutral-500 mt-1">
                    <span>P25 (${ppcData.minTopSearchBid.toFixed(2)})</span>
                    <span>Suggested (${ppcData.suggestedExactBid.toFixed(2)})</span>
                    <span>P90 (${ppcData.maxTopSearchBid.toFixed(2)})</span>
                  </div>
                </div>
              </div>

              <div className="text-xs font-bold text-neutral-600 space-y-1 pt-1">
                <div className="flex justify-between">
                  <span>Recommended Top-of-Search Boost:</span>
                  <span className="font-black text-indigo-900">+45% to +65%</span>
                </div>
                <div className="flex justify-between">
                  <span>Daily Clicks Needed for Rank Velocity:</span>
                  <span className="font-black text-emerald-700">{ppcData.estimatedDailyClicksToRank} clicks/day</span>
                </div>
              </div>
            </div>

            {/* Right Column: Break-Even CPC & Budget Planner */}
            <div className="bg-white border-2 border-neutral-900 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-4">
              <span className="text-xs font-black uppercase tracking-wider text-neutral-500">
                Break-Even CPC & Ad Spend Planner
              </span>

              <div className="bg-emerald-50 border-2 border-emerald-900 p-4 rounded-2xl">
                <div className="text-xs font-bold text-emerald-900 uppercase tracking-tight">Break-Even Max CPC</div>
                <div className="text-3xl font-black text-emerald-950 mt-1">
                  ${ppcData.breakEvenCPC.toFixed(2)}
                </div>
                <p className="text-[11px] font-medium text-emerald-800 mt-1">
                  Formula: Price (${targetPrice}) × Net Margin ({customMargin}%) × CVR ({customCvr}%)
                </p>
              </div>

              {/* Target ACOS Guardrail Display */}
              <div className="bg-indigo-50 border border-indigo-200 p-3 rounded-2xl space-y-1 text-xs">
                <div className="flex justify-between items-center font-black text-indigo-950">
                  <span>Target ACOS Limit (Pre-Ad Margin × 0.75):</span>
                  <span className="text-indigo-700">{campaignAllocation.targetAcosLimitPct}%</span>
                </div>
                <div className="flex justify-between items-center font-bold text-indigo-800 text-[11px]">
                  <span>Pre-Ad Margin Base:</span>
                  <span>{campaignAllocation.preAdProfitMarginPct}%</span>
                </div>
                <div className="flex justify-between items-center font-bold text-indigo-800 text-[11px]">
                  <span>Max TACoS Limit:</span>
                  <span>{campaignAllocation.tacosLimitPct}%</span>
                </div>
              </div>

              {/* Sliders */}
              <div className="space-y-3 text-xs font-bold text-neutral-700">
                <div>
                  <div className="flex justify-between mb-1">
                    <span>Simulated Product Margin:</span>
                    <span className="font-black text-indigo-900">{customMargin}%</span>
                  </div>
                  <input
                    type="range"
                    min="15"
                    max="60"
                    value={customMargin}
                    onChange={(e) => setCustomMargin(parseInt(e.target.value))}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span>Expected Conversion Rate (CVR):</span>
                    <span className="font-black text-indigo-900">{customCvr}%</span>
                  </div>
                  <input
                    type="range"
                    min="5"
                    max="25"
                    value={customCvr}
                    onChange={(e) => setCustomCvr(parseInt(e.target.value))}
                    className="w-full accent-indigo-600 cursor-pointer"
                  />
                </div>
              </div>

              <div className="pt-2 border-t border-neutral-200 text-xs font-bold text-neutral-600 space-y-1">
                <div className="flex justify-between">
                  <span>Target Launch ACOS:</span>
                  <span className="font-black text-neutral-900">{ppcData.targetACOS}%</span>
                </div>
                <div className="flex justify-between">
                  <span>Estimated Monthly Launch Ad Spend:</span>
                  <span className="font-black text-neutral-900">${ppcData.estimatedMonthlyPpcSpend.toLocaleString()}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Segmented PPC Campaign Allocation Architecture Panel */}
          <div className="bg-white border-2 border-neutral-900 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b-2 border-neutral-900 pb-3">
              <div>
                <h3 className="text-base font-black text-neutral-950 flex items-center gap-2 uppercase tracking-tight">
                  <span>Segmented PPC Campaign Allocation Architecture</span>
                  <span className="px-2.5 py-0.5 bg-indigo-100 text-indigo-950 rounded-full text-xs font-bold border border-indigo-900">
                    4 Campaigns
                  </span>
                </h3>
                <p className="text-xs font-bold text-neutral-500 mt-0.5">
                  Exact Match (Core Blue Ocean Void) • Phrase Match (Long-Tail) • Broad Modifier (Discovery) • ASIN Targeting (Defect Attack)
                </p>
              </div>

              <div className="text-xs font-black bg-emerald-100 text-emerald-950 border border-emerald-900 px-3 py-1.5 rounded-xl">
                <span>Target ACOS Limit ≤ {campaignAllocation.targetAcosLimitPct}%</span>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Campaign 1: Exact Match */}
              <div className="bg-indigo-50/70 border-2 border-indigo-900 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 bg-indigo-900 text-white rounded text-[10px] font-black uppercase">
                    Exact Match
                  </span>
                  <span className="text-xs font-black text-indigo-950 font-mono">
                    {campaignAllocation.exactMatch.suggestedBudgetSharePct}% Budget
                  </span>
                </div>
                <div>
                  <h4 className="font-black text-xs text-indigo-950">{campaignAllocation.exactMatch.name}</h4>
                  <p className="text-[11px] font-medium text-indigo-900 mt-1 line-clamp-2">{campaignAllocation.exactMatch.description}</p>
                </div>
                <div className="pt-2 border-t border-indigo-200 text-xs font-bold text-indigo-950 space-y-1">
                  <div className="flex justify-between">
                    <span>Target CVR:</span>
                    <span className="font-black text-emerald-700">{campaignAllocation.exactMatch.targetCvrPct}% (12–18%)</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Suggested Bid:</span>
                    <span className="font-black">${campaignAllocation.exactMatch.bid.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Target ACOS:</span>
                    <span className="font-black text-indigo-700">≤ {campaignAllocation.exactMatch.targetAcosPct}%</span>
                  </div>
                </div>
              </div>

              {/* Campaign 2: Phrase Match */}
              <div className="bg-neutral-50 border-2 border-neutral-900 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 bg-neutral-900 text-white rounded text-[10px] font-black uppercase">
                    Phrase Match
                  </span>
                  <span className="text-xs font-black text-neutral-900 font-mono">
                    {campaignAllocation.phraseMatch.suggestedBudgetSharePct}% Budget
                  </span>
                </div>
                <div>
                  <h4 className="font-black text-xs text-neutral-950">{campaignAllocation.phraseMatch.name}</h4>
                  <p className="text-[11px] font-medium text-neutral-700 mt-1 line-clamp-2">{campaignAllocation.phraseMatch.description}</p>
                </div>
                <div className="pt-2 border-t border-neutral-200 text-xs font-bold text-neutral-950 space-y-1">
                  <div className="flex justify-between">
                    <span>Target CVR:</span>
                    <span className="font-black text-emerald-700">{campaignAllocation.phraseMatch.targetCvrPct}% (8–12%)</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Suggested Bid:</span>
                    <span className="font-black">${campaignAllocation.phraseMatch.bid.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Target ACOS:</span>
                    <span className="font-black text-neutral-700">≤ {campaignAllocation.phraseMatch.targetAcosPct}%</span>
                  </div>
                </div>
              </div>

              {/* Campaign 3: Broad Modifier */}
              <div className="bg-neutral-50 border-2 border-neutral-900 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 bg-amber-900 text-white rounded text-[10px] font-black uppercase">
                    Broad Modifier
                  </span>
                  <span className="text-xs font-black text-amber-950 font-mono">
                    {campaignAllocation.broadMatch.suggestedBudgetSharePct}% Budget
                  </span>
                </div>
                <div>
                  <h4 className="font-black text-xs text-neutral-950">{campaignAllocation.broadMatch.name}</h4>
                  <p className="text-[11px] font-medium text-neutral-700 mt-1 line-clamp-2">{campaignAllocation.broadMatch.description}</p>
                </div>
                <div className="pt-2 border-t border-neutral-200 text-xs font-bold text-neutral-950 space-y-1">
                  <div className="flex justify-between">
                    <span>Target CVR:</span>
                    <span className="font-black text-emerald-700">{campaignAllocation.broadMatch.targetCvrPct}% (5–8%)</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Suggested Bid:</span>
                    <span className="font-black">${campaignAllocation.broadMatch.bid.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Target ACOS:</span>
                    <span className="font-black text-neutral-700">≤ {campaignAllocation.broadMatch.targetAcosPct}%</span>
                  </div>
                </div>
              </div>

              {/* Campaign 4: ASIN Targeting */}
              <div className="bg-rose-50/70 border-2 border-rose-900 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 bg-rose-900 text-white rounded text-[10px] font-black uppercase">
                    ASIN Targeting
                  </span>
                  <span className="text-xs font-black text-rose-950 font-mono">
                    {campaignAllocation.asinTargeting.suggestedBudgetSharePct}% Budget
                  </span>
                </div>
                <div>
                  <h4 className="font-black text-xs text-rose-950">{campaignAllocation.asinTargeting.name}</h4>
                  <p className="text-[11px] font-medium text-rose-900 mt-1 line-clamp-2">{campaignAllocation.asinTargeting.description}</p>
                </div>
                <div className="pt-2 border-t border-rose-200 text-xs font-bold text-rose-950 space-y-1">
                  <div className="flex justify-between">
                    <span>Target ASINs:</span>
                    <span className="font-black text-rose-900 font-mono text-[10px]">{campaignAllocation.asinTargeting.targetAsins?.slice(0, 2).join(', ')}...</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Suggested Bid:</span>
                    <span className="font-black">${campaignAllocation.asinTargeting.bid.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Target ACOS:</span>
                    <span className="font-black text-rose-900">≤ {campaignAllocation.asinTargeting.targetAcosPct}%</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PRICING ELASTICITY & MINIMUM VIABLE PRICE (MVP) */}
      {activeSubTab === 'pricing' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column: MVP & Price Recommendation Card */}
          <div className="bg-white border-2 border-neutral-900 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-4">
            <span className="text-xs font-black uppercase tracking-wider text-neutral-500">
              Minimum Viable Price (MVP) Threshold
            </span>

            <div className="bg-amber-50 border-2 border-amber-900 p-4 rounded-2xl">
              <div className="text-xs font-bold text-amber-900 uppercase tracking-tight">Minimum Viable Price (0% Loss Line)</div>
              <div className="text-3xl font-black text-amber-950 mt-1">
                ${pricingData.minimumViablePrice.toFixed(2)}
              </div>
              <p className="text-[11px] font-medium text-amber-800 mt-1">
                Any selling price below this loses money after FBA, storage, COGS, and return reserves.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 text-center text-xs">
              <div className="bg-emerald-50 p-3 rounded-2xl border border-emerald-900">
                <div className="font-bold text-emerald-900">Recommended 32% Margin</div>
                <div className="text-lg font-black text-emerald-950 mt-1">${pricingData.targetRecommendedPrice.toFixed(2)}</div>
              </div>
              <div className="bg-indigo-50 p-3 rounded-2xl border border-indigo-900">
                <div className="font-bold text-indigo-900">Premium Branding</div>
                <div className="text-lg font-black text-indigo-950 mt-1">${pricingData.premiumPrice.toFixed(2)}</div>
              </div>
            </div>

            <div className="pt-2 border-t border-neutral-200 text-xs font-bold text-neutral-700 space-y-2">
              <div className="flex items-center justify-between">
                <span>Buy-Box Suppression Risk:</span>
                <span className={`px-2 py-0.5 rounded-md font-black ${
                  pricingData.mapPricePolicy.suppressionRiskLevel === 'Low' ? 'bg-emerald-100 text-emerald-900' : 'bg-rose-100 text-rose-900'
                }`}>
                  {pricingData.mapPricePolicy.suppressionRiskLevel} Risk
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Suggested MAP Floor:</span>
                <span className="font-black text-neutral-900">${pricingData.mapPricePolicy.suggestedMAP.toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span>Price Elasticity Coefficient:</span>
                <span className="font-black text-neutral-900 font-mono">{pricingData.priceElasticityScore}</span>
              </div>
            </div>
          </div>

          {/* Right 2-Columns: Price Margin & Monthly Profit Sensitivity Ladder */}
          <div className="lg:col-span-2 bg-white border-2 border-neutral-900 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-black text-neutral-950 uppercase tracking-tight">
                  Price Elasticity & Monthly Profit Sensitivity Ladder
                </h4>
                <p className="text-xs font-bold text-neutral-500">
                  Simulates unit volume drop vs profit expansion across different retail price points.
                </p>
              </div>
            </div>

            <div className="overflow-x-auto border-2 border-neutral-900 rounded-2xl">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-neutral-100 border-b-2 border-neutral-900 font-black text-neutral-900">
                    <th className="py-2.5 px-3">Price Point</th>
                    <th className="py-2.5 px-3">Net Profit / Unit</th>
                    <th className="py-2.5 px-3">Margin %</th>
                    <th className="py-2.5 px-3">ROI %</th>
                    <th className="py-2.5 px-3">Est. Daily Sales</th>
                    <th className="py-2.5 px-3">Est. Monthly Profit</th>
                    <th className="py-2.5 px-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 font-bold text-neutral-800">
                  {pricingData.marginCurve.map((row) => (
                    <tr 
                      key={row.price}
                      className={row.price === targetPrice ? 'bg-indigo-50 font-black text-indigo-950' : 'hover:bg-neutral-50'}
                    >
                      <td className="py-2.5 px-3 font-mono">${row.price.toFixed(2)}</td>
                      <td className="py-2.5 px-3 font-mono">${row.netProfit.toFixed(2)}</td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded text-[11px] ${
                          row.marginPercent >= 30 ? 'bg-emerald-100 text-emerald-900' : 
                          row.marginPercent > 0 ? 'bg-amber-100 text-amber-900' : 'bg-rose-100 text-rose-900'
                        }`}>
                          {row.marginPercent}%
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-neutral-700">{row.roiPercent}%</td>
                      <td className="py-2.5 px-3">{row.estimatedDailySales} units/day</td>
                      <td className="py-2.5 px-3 font-black text-emerald-700 font-mono">
                        ${row.estimatedMonthlyProfit.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {row.price === targetPrice ? (
                          <span className="px-2 py-0.5 bg-indigo-600 text-white rounded-full text-[10px] font-black uppercase">Current</span>
                        ) : row.marginPercent >= 30 ? (
                          <span className="text-emerald-700 text-[11px] font-bold">Optimal</span>
                        ) : (
                          <span className="text-neutral-400 text-[11px]">Low Margin</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Formula Transparency Modal */}
      {showFormulaModal && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-sm">
          <div className="bg-white border-4 border-neutral-900 rounded-3xl max-w-2xl w-full p-6 shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b-2 border-neutral-900 pb-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-amber-500" />
                <h3 className="text-base font-black text-neutral-950 uppercase">Mathematical Models & Formula Transparency</h3>
              </div>
              <button
                onClick={() => setShowFormulaModal(false)}
                className="p-1 rounded-xl hover:bg-neutral-100 text-neutral-700 font-black text-sm"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs font-medium text-neutral-800">
              <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-300">
                <h4 className="font-black text-neutral-950 mb-1">1. BSR-to-Daily-Sales Power-Law Decay</h4>
                <code className="block bg-neutral-900 text-amber-300 p-2 rounded-xl font-mono text-[11px] my-1">
                  Daily Sales = round(a × BSR^(-b))
                </code>
                <p className="text-neutral-600">
                  Where constant `a` and decay exponent `b` are empirically fitted to Amazon category volume curves (e.g. Home & Kitchen: a=19,500, b=0.725).
                </p>
              </div>

              <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-300">
                <h4 className="font-black text-neutral-950 mb-1">2. Helium 10 / ABA Zipfian Search Volume Model</h4>
                <code className="block bg-neutral-900 text-indigo-300 p-2 rounded-xl font-mono text-[11px] my-1">
                  Search Volume = round(1,420,000 × SFR^(-0.495))
                </code>
                <p className="text-neutral-600">
                  Maps Amazon Search Frequency Rank (SFR) directly into absolute monthly shopper search counts.
                </p>
              </div>

              <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-300">
                <h4 className="font-black text-neutral-950 mb-1">3. Minimum Viable Price (MVP)</h4>
                <code className="block bg-neutral-900 text-emerald-300 p-2 rounded-xl font-mono text-[11px] my-1">
                  MVP = (COGS + FBA Pick&Pack + Storage + Inbound + PPC Allowance) / (1 - ReferralRate - ReturnReserve)
                </code>
                <p className="text-neutral-600">
                  Defines the mathematical floor below which the product incurs a net loss per unit.
                </p>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setShowFormulaModal(false)}
                className="px-5 py-2.5 bg-neutral-900 text-white font-black text-xs uppercase tracking-tight rounded-2xl border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
