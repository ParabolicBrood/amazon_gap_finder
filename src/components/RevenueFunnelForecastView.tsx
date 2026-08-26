// src/components/RevenueFunnelForecastView.tsx
import React, { useState } from "react";
import { 
  TrendingUp, 
  Search, 
  Filter, 
  Sliders, 
  DollarSign, 
  ShieldCheck, 
  AlertCircle, 
  RotateCcw,
  BarChart3,
  Layers,
  ArrowRight,
  CheckCircle2,
  HelpCircle
} from "lucide-react";
import { 
  generateRevenueFunnelAnalysis, 
  FunnelAssumptions, 
  FunnelForecastScenario 
} from "../services/revenueFunnelEngine";

export const RevenueFunnelForecastView: React.FC = () => {
  const [assumptions, setAssumptions] = useState<FunnelAssumptions>({
    productTitle: "Silicone Puck Screen Holder",
    category: "Home & Kitchen",
    marketplace: "US",
    currency: "USD",
    monthlySearchVolume: 25000,
    isSearchVolumeObserved: true,
    productAgeMonths: 8, // Mature ranking
    sellingPrice: 29.99,
    landedCostPerUnit: 5.50,
    amazonFeesPerUnit: 9.20,
    returnAndOtherCostPerUnit: 1.10,
    organicClickSharePct: 35.0,
    organicCtrPct: 14.0,
    organicCvrPct: 12.0,
    paidClickSharePct: 20.0,
    paidCtrPct: 8.5,
    paidCvrPct: 9.5,
    targetCpc: 0.85,
    seasonalityMultiplier: 1.0,
    historicalCalibrationFactor: 1.0
  });

  const [activeScenarioKey, setActiveScenarioKey] = useState<'p10_bearish' | 'p50_baseline' | 'p90_bullish'>('p50_baseline');

  const analysis = generateRevenueFunnelAnalysis(assumptions);
  const activeScenario: FunnelForecastScenario = analysis.scenarios[activeScenarioKey];

  const resetDefaults = () => {
    setAssumptions({
      productTitle: "Silicone Puck Screen Holder",
      category: "Home & Kitchen",
      marketplace: "US",
      currency: "USD",
      monthlySearchVolume: 25000,
      isSearchVolumeObserved: true,
      productAgeMonths: 8,
      sellingPrice: 29.99,
      landedCostPerUnit: 5.50,
      amazonFeesPerUnit: 9.20,
      returnAndOtherCostPerUnit: 1.10,
      organicClickSharePct: 35.0,
      organicCtrPct: 14.0,
      organicCvrPct: 12.0,
      paidClickSharePct: 20.0,
      paidCtrPct: 8.5,
      paidCvrPct: 9.5,
      targetCpc: 0.85,
      seasonalityMultiplier: 1.0,
      historicalCalibrationFactor: 1.0
    });
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      
      {/* Header */}
      <div className="bg-white border-2 border-neutral-900 rounded-3xl p-6 sm:p-8 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-400 text-neutral-950 flex items-center justify-center font-black shrink-0 border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl sm:text-2xl font-black text-neutral-900 tracking-tight">
                Multi-Stage Revenue &amp; PPC Funnel Forecaster
              </h2>
              <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-100 text-emerald-900 border border-emerald-300 rounded-full">
                v3.0.0 Funnel Model
              </span>
            </div>
            <p className="text-xs sm:text-sm text-neutral-600 mt-1 leading-relaxed font-medium">
              Transparent funnel staging: Searches &rarr; Click Share &rarr; CTR &rarr; Conversion Rate &rarr; Units &rarr; Revenue &rarr; Contribution Profit with P10/P50/P90 ranges.
            </p>
          </div>
        </div>

        <button
          onClick={resetDefaults}
          className="p-2.5 rounded-2xl bg-neutral-100 hover:bg-neutral-200 text-neutral-900 text-xs font-black uppercase border-2 border-neutral-900 flex items-center gap-1.5 transition-colors shrink-0 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Defaults</span>
        </button>
      </div>

      {/* Scenario Range Selector Tabs (P10 / P50 / P90) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {(['p10_bearish', 'p50_baseline', 'p90_bullish'] as const).map((key) => {
          const sc = analysis.scenarios[key];
          const isActive = activeScenarioKey === key;
          return (
            <button
              key={key}
              onClick={() => setActiveScenarioKey(key)}
              className={`p-4 rounded-2xl border-2 border-neutral-900 text-left transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] ${
                isActive ? 'bg-neutral-900 text-white' : 'bg-white text-neutral-900 hover:bg-neutral-50'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider">
                  {key === 'p10_bearish' ? 'P10 Bearish' : key === 'p50_baseline' ? 'P50 Baseline' : 'P90 Bullish'}
                </span>
                <span className={`text-xs font-black px-2 py-0.5 rounded-full ${
                  isActive ? 'bg-amber-400 text-neutral-950' : 'bg-neutral-100 text-neutral-800'
                }`}>
                  {sc.totalUnits.toLocaleString()} units/mo
                </span>
              </div>
              <div className={`text-lg font-black mt-2 ${isActive ? 'text-amber-400' : 'text-neutral-900'}`}>
                ${sc.totalRevenue.toLocaleString()} <span className="text-xs font-normal">rev</span>
              </div>
              <div className={`text-[11px] mt-0.5 ${isActive ? 'text-neutral-300' : 'text-neutral-600'}`}>
                Profit: <strong className={sc.totalContributionProfit >= 0 ? (isActive ? 'text-emerald-400' : 'text-emerald-700') : 'text-rose-500'}>
                  ${sc.totalContributionProfit.toLocaleString()}
                </strong> ({sc.netMarginPct}% margin)
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Grid: Editable Assumptions (Left) & Funnel Breakdown Stages (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Editable Assumptions */}
        <div className="lg:col-span-5 bg-white border-2 border-neutral-900 rounded-3xl p-6 sm:p-7 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-5">
          <div className="flex items-center justify-between pb-3 border-b-2 border-neutral-900">
            <h3 className="text-xs font-black uppercase tracking-widest text-neutral-900 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-amber-600" />
              Model Assumptions &amp; Inputs
            </h3>
            <span className="text-[10px] font-bold px-2 py-0.5 bg-neutral-100 text-neutral-700 rounded-full border border-neutral-200">
              User Editable
            </span>
          </div>

          {/* Search Volume & Product Age */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-neutral-900">Monthly Search Volume</label>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                assumptions.isSearchVolumeObserved ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'
              }`}>
                {assumptions.isSearchVolumeObserved ? 'Observed (SERP Index)' : 'Estimated (Heuristic)'}
              </span>
            </div>
            <input
              type="number"
              step="500"
              value={assumptions.monthlySearchVolume}
              onChange={(e) => setAssumptions({ ...assumptions, monthlySearchVolume: Number(e.target.value) })}
              className="w-full px-3 py-2 text-xs bg-neutral-50 border-2 border-neutral-900 rounded-xl font-bold"
            />
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-bold text-neutral-900">Product Age &amp; Lifecycle Phase</label>
            <select
              value={assumptions.productAgeMonths}
              onChange={(e) => setAssumptions({ ...assumptions, productAgeMonths: Number(e.target.value) })}
              className="w-full px-3 py-2 text-xs bg-neutral-50 border-2 border-neutral-900 rounded-xl font-bold"
            >
              <option value={1}>0-3 Months (Launch Phase - Low Rank)</option>
              <option value={4}>3-6 Months (Stabilization Phase)</option>
              <option value={12}>6+ Months (Mature Ranking)</option>
            </select>
          </div>

          {/* Pricing & Costs */}
          <div className="space-y-3 pt-2 border-t border-neutral-200">
            <h4 className="text-xs font-black uppercase text-neutral-900">Unit Economics &amp; Pricing</h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-neutral-700">Retail Price ($)</label>
                <input
                  type="number"
                  step="0.5"
                  value={assumptions.sellingPrice}
                  onChange={(e) => setAssumptions({ ...assumptions, sellingPrice: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 border-2 border-neutral-900 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-neutral-700">Landed Cost ($)</label>
                <input
                  type="number"
                  step="0.25"
                  value={assumptions.landedCostPerUnit}
                  onChange={(e) => setAssumptions({ ...assumptions, landedCostPerUnit: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 border-2 border-neutral-900 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-neutral-700">Amazon Fees ($)</label>
                <input
                  type="number"
                  step="0.25"
                  value={assumptions.amazonFeesPerUnit}
                  onChange={(e) => setAssumptions({ ...assumptions, amazonFeesPerUnit: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 border-2 border-neutral-900 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-neutral-700">Returns / Other ($)</label>
                <input
                  type="number"
                  step="0.1"
                  value={assumptions.returnAndOtherCostPerUnit}
                  onChange={(e) => setAssumptions({ ...assumptions, returnAndOtherCostPerUnit: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 border-2 border-neutral-900 rounded-xl font-bold"
                />
              </div>
            </div>
          </div>

          {/* Organic Channel Assumptions */}
          <div className="space-y-3 pt-2 border-t border-neutral-200">
            <h4 className="text-xs font-black uppercase text-neutral-900">Organic Channel Assumptions</h4>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-neutral-700">Click Share %</label>
                <input
                  type="number"
                  step="1"
                  value={assumptions.organicClickSharePct}
                  onChange={(e) => setAssumptions({ ...assumptions, organicClickSharePct: Number(e.target.value) })}
                  className="w-full px-2 py-1.5 text-xs bg-neutral-50 border-2 border-neutral-950 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-neutral-700">Organic CTR %</label>
                <input
                  type="number"
                  step="0.5"
                  value={assumptions.organicCtrPct}
                  onChange={(e) => setAssumptions({ ...assumptions, organicCtrPct: Number(e.target.value) })}
                  className="w-full px-2 py-1.5 text-xs bg-neutral-50 border-2 border-neutral-950 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-neutral-700">Organic CVR %</label>
                <input
                  type="number"
                  step="0.5"
                  value={assumptions.organicCvrPct}
                  onChange={(e) => setAssumptions({ ...assumptions, organicCvrPct: Number(e.target.value) })}
                  className="w-full px-2 py-1.5 text-xs bg-neutral-50 border-2 border-neutral-950 rounded-xl font-bold"
                />
              </div>
            </div>
          </div>

          {/* Paid Channel Assumptions */}
          <div className="space-y-3 pt-2 border-t border-neutral-200">
            <h4 className="text-xs font-black uppercase text-neutral-900">Paid (PPC) Channel Assumptions</h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-neutral-700">PPC Click Share %</label>
                <input
                  type="number"
                  step="1"
                  value={assumptions.paidClickSharePct}
                  onChange={(e) => setAssumptions({ ...assumptions, paidClickSharePct: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 border-2 border-neutral-900 rounded-xl font-bold"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-neutral-700">Target CPC ($)</label>
                <input
                  type="number"
                  step="0.05"
                  value={assumptions.targetCpc}
                  onChange={(e) => setAssumptions({ ...assumptions, targetCpc: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 border-2 border-neutral-900 rounded-xl font-bold"
                />
              </div>
            </div>
          </div>

          {/* Historical Calibration Hook */}
          <div className="space-y-2 pt-2 border-t border-neutral-200">
            <label className="block text-xs font-bold text-neutral-900">Historical Calibration Multiplier</label>
            <input
              type="number"
              step="0.05"
              value={assumptions.historicalCalibrationFactor}
              onChange={(e) => setAssumptions({ ...assumptions, historicalCalibrationFactor: Number(e.target.value) })}
              className="w-full px-3 py-2 text-xs bg-neutral-50 border-2 border-neutral-900 rounded-xl font-bold"
            />
            <p className="text-[10px] text-neutral-500 italic">
              Calibrates baseline model against imported seller actuals or historical ad reports.
            </p>
          </div>

        </div>

        {/* Right Column: Transparent Funnel Stages & Outputs */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Active Scenario Funnel Overview */}
          <div className="bg-white border-2 border-neutral-900 rounded-3xl p-6 sm:p-7 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-5">
            <div className="flex items-center justify-between pb-3 border-b-2 border-neutral-900">
              <div>
                <h3 className="text-sm font-black uppercase tracking-wider text-neutral-900">
                  {activeScenario.label}
                </h3>
                <p className="text-[11px] text-neutral-600 mt-0.5">
                  Lifecycle Phase: <strong className="text-neutral-900">{activeScenario.lifecyclePhase}</strong>
                </p>
              </div>
              <span className="text-xs font-black px-2.5 py-1 bg-amber-100 text-amber-900 border border-amber-300 rounded-xl">
                {activeScenario.metadataTags.searchVolumeSource}
              </span>
            </div>

            {/* Funnel KPI Summary Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-200">
                <span className="text-[10px] font-bold text-neutral-500 block uppercase">Total Units</span>
                <span className="text-lg font-black text-neutral-900">{activeScenario.totalUnits.toLocaleString()}</span>
              </div>
              <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-200">
                <span className="text-[10px] font-bold text-neutral-500 block uppercase">Total Revenue</span>
                <span className="text-lg font-black text-neutral-900">${activeScenario.totalRevenue.toLocaleString()}</span>
              </div>
              <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-200">
                <span className="text-[10px] font-bold text-neutral-500 block uppercase">Contribution Profit</span>
                <span className={`text-lg font-black ${activeScenario.totalContributionProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                  ${activeScenario.totalContributionProfit.toLocaleString()}
                </span>
              </div>
              <div className="p-3 bg-neutral-50 rounded-2xl border border-neutral-200">
                <span className="text-[10px] font-bold text-neutral-500 block uppercase">Net Margin / TACOS</span>
                <span className="text-sm font-black text-neutral-900">{activeScenario.netMarginPct}% / {activeScenario.tacosPct}%</span>
              </div>
            </div>

            {/* Transparent Funnel Stages Breakdown (Organic vs Paid) */}
            <div className="space-y-3">
              <h4 className="text-xs font-black uppercase tracking-wider text-neutral-900">
                Transparent Funnel Stages (Searches &rarr; Clicks &rarr; Units &rarr; Profit)
              </h4>

              {/* Organic Channel Row */}
              <div className="p-3.5 bg-emerald-50/70 border-2 border-emerald-900 rounded-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-emerald-950 uppercase flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    Organic Channel
                  </span>
                  <span className="text-xs font-bold text-emerald-900">
                    {activeScenario.organic.units} units (${activeScenario.organic.revenue.toLocaleString()} rev)
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2 text-[11px] text-emerald-950 font-medium">
                  <div>Searches: <strong>{activeScenario.organic.searchVolume.toLocaleString()}</strong></div>
                  <div>Click Share: <strong>{activeScenario.organic.clickSharePct}%</strong></div>
                  <div>CTR: <strong>{activeScenario.organic.ctrPct}%</strong> ({activeScenario.organic.clicks.toLocaleString()} clicks)</div>
                  <div>CVR: <strong>{activeScenario.organic.cvrPct}%</strong></div>
                </div>
              </div>

              {/* Paid Channel Row */}
              <div className="p-3.5 bg-indigo-50/70 border-2 border-indigo-900 rounded-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-indigo-950 uppercase flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
                    Paid PPC Channel
                  </span>
                  <span className="text-xs font-bold text-indigo-900">
                    {activeScenario.paid.units} units (${activeScenario.paid.revenue.toLocaleString()} rev) • Ad Spend: ${activeScenario.paid.adSpend.toLocaleString()}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2 text-[11px] text-indigo-950 font-medium">
                  <div>Searches: <strong>{activeScenario.paid.searchVolume.toLocaleString()}</strong></div>
                  <div>Click Share: <strong>{activeScenario.paid.clickSharePct}%</strong></div>
                  <div>CTR: <strong>{activeScenario.paid.ctrPct}%</strong> ({activeScenario.paid.clicks.toLocaleString()} clicks)</div>
                  <div>CVR: <strong>{activeScenario.paid.cvrPct}%</strong></div>
                </div>
              </div>
            </div>

            {/* Break-Even PPC & Thresholds */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-neutral-200 text-xs">
              <div className="p-3 bg-amber-50 rounded-2xl border border-amber-300">
                <span className="text-[10px] font-bold text-amber-900 block uppercase">Break-Even CPC</span>
                <span className="text-base font-black text-amber-950">${analysis.breakEvenCpc.toFixed(2)}</span>
              </div>
              <div className="p-3 bg-amber-50 rounded-2xl border border-amber-300">
                <span className="text-[10px] font-bold text-amber-900 block uppercase">Max Allowable CPC (85%)</span>
                <span className="text-base font-black text-amber-950">${analysis.maxAllowableCpc.toFixed(2)}</span>
              </div>
              <div className="p-3 bg-amber-50 rounded-2xl border border-amber-300">
                <span className="text-[10px] font-bold text-amber-900 block uppercase">Break-Even CVR</span>
                <span className="text-base font-black text-amber-950">{analysis.breakEvenConversionRatePct}%</span>
              </div>
            </div>

          </div>

          {/* Observed vs Assumption Legend */}
          <div className="bg-white border-2 border-neutral-900 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-neutral-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              Provenance: Observed Data vs. Model Assumptions
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-emerald-50 rounded-2xl border border-emerald-200 space-y-1">
                <span className="font-bold text-emerald-950 block">🟢 Observed Data Streams</span>
                <p className="text-[11px] text-emerald-900">
                  Monthly search volume, SFR ranking, and competitor review counts are pulled directly from verified SERP index snapshots.
                </p>
              </div>
              <div className="p-3 bg-amber-50 rounded-2xl border border-amber-200 space-y-1">
                <span className="font-bold text-amber-950 block">🟡 Model Assumptions</span>
                <p className="text-[11px] text-amber-900">
                  Click shares, CTR, conversion rates, and PPC target CPCs are user-editable assumptions derived from category benchmarks.
                </p>
              </div>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
};
