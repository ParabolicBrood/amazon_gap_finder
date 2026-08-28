// src/components/RevenueFunnelForecastView.tsx
import React, { useState, useMemo, useCallback } from "react";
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

  const analysis = useMemo(() => generateRevenueFunnelAnalysis(assumptions), [assumptions]);
  const activeScenario: FunnelForecastScenario = analysis.scenarios[activeScenarioKey];

  const resetDefaults = useCallback(() => {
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
  }, []);

  const applyPreset = useCallback((preset: "dietary_supplement" | "kitchen_gadget" | "coffee_gear") => {
    if (preset === "dietary_supplement") {
      setAssumptions({
        productTitle: "Liposomal Berberine 1200mg Capsules",
        category: "Health & Household",
        marketplace: "US",
        currency: "USD",
        monthlySearchVolume: 65000,
        isSearchVolumeObserved: true,
        productAgeMonths: 12,
        sellingPrice: 29.99,
        landedCostPerUnit: 4.80,
        amazonFeesPerUnit: 8.70,
        returnAndOtherCostPerUnit: 0.90,
        organicClickSharePct: 38.0,
        organicCtrPct: 15.0,
        organicCvrPct: 14.5,
        paidClickSharePct: 22.0,
        paidCtrPct: 9.0,
        paidCvrPct: 11.0,
        targetCpc: 1.15,
        seasonalityMultiplier: 1.0,
        historicalCalibrationFactor: 1.0
      });
    } else if (preset === "kitchen_gadget") {
      setAssumptions({
        productTitle: "Stainless Steel Garlic Press & Rocker",
        category: "Home & Kitchen",
        marketplace: "US",
        currency: "USD",
        monthlySearchVolume: 35000,
        isSearchVolumeObserved: true,
        productAgeMonths: 6,
        sellingPrice: 24.99,
        landedCostPerUnit: 3.90,
        amazonFeesPerUnit: 7.50,
        returnAndOtherCostPerUnit: 0.80,
        organicClickSharePct: 32.0,
        organicCtrPct: 13.0,
        organicCvrPct: 11.5,
        paidClickSharePct: 18.0,
        paidCtrPct: 8.0,
        paidCvrPct: 9.0,
        targetCpc: 0.75,
        seasonalityMultiplier: 1.0,
        historicalCalibrationFactor: 1.0
      });
    } else if (preset === "coffee_gear") {
      setAssumptions({
        productTitle: "58mm Espresso Puck Screen & Holder",
        category: "Home & Kitchen",
        marketplace: "US",
        currency: "USD",
        monthlySearchVolume: 18000,
        isSearchVolumeObserved: true,
        productAgeMonths: 8,
        sellingPrice: 44.99,
        landedCostPerUnit: 7.20,
        amazonFeesPerUnit: 12.80,
        returnAndOtherCostPerUnit: 1.50,
        organicClickSharePct: 40.0,
        organicCtrPct: 16.0,
        organicCvrPct: 13.0,
        paidClickSharePct: 25.0,
        paidCtrPct: 10.0,
        paidCvrPct: 10.5,
        targetCpc: 0.95,
        seasonalityMultiplier: 1.0,
        historicalCalibrationFactor: 1.0
      });
    }
  }, []);

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-400 text-neutral-950 flex items-center justify-center font-black shrink-0 border-2 border-neutral-900 dark:border-slate-800 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
            <TrendingUp className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl sm:text-2xl font-black text-neutral-900 dark:text-white tracking-tight">
                Multi-Stage Revenue &amp; PPC Funnel Forecaster
              </h2>
              <span className="text-[10px] font-bold px-2 py-0.5 bg-emerald-100 text-emerald-950 border border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800 rounded-full">
                v3.0.0 Funnel Model
              </span>
            </div>
            <p className="text-xs sm:text-sm text-neutral-600 dark:text-slate-400 mt-1 leading-relaxed font-medium">
              Transparent funnel staging: Searches &rarr; Click Share &rarr; CTR &rarr; Conversion Rate &rarr; Units &rarr; Revenue &rarr; Contribution Profit with P10/P50/P90 ranges.
            </p>
          </div>
        </div>

        <button
          onClick={resetDefaults}
          className="p-2.5 rounded-2xl bg-neutral-100 dark:bg-slate-800 hover:bg-neutral-200 dark:hover:bg-slate-700 text-neutral-900 dark:text-slate-100 text-xs font-black uppercase border-2 border-neutral-900 dark:border-slate-700 flex items-center gap-1.5 transition-colors shrink-0 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Defaults</span>
        </button>
      </div>

      {/* Interactive Starter Presets Bar */}
      <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-4 sm:p-5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-neutral-900 dark:text-slate-100">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-amber-500" />
          <span className="text-xs font-black uppercase tracking-wider text-neutral-700 dark:text-slate-300">
            Funnel Starter Presets:
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => applyPreset("dietary_supplement")}
            className="px-3.5 py-2 rounded-xl bg-amber-100 dark:bg-amber-950/60 hover:bg-amber-200 dark:hover:bg-amber-900/60 text-amber-950 dark:text-amber-300 text-xs font-black border-2 border-neutral-900 dark:border-amber-800 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none active:translate-x-0.5 active:translate-y-0.5"
          >
            Dietary Supplement $30
          </button>
          <button
            onClick={() => applyPreset("kitchen_gadget")}
            className="px-3.5 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-950 dark:text-indigo-300 text-xs font-black border-2 border-neutral-900 dark:border-indigo-800 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none active:translate-x-0.5 active:translate-y-0.5"
          >
            Kitchen Gadget $25
          </button>
          <button
            onClick={() => applyPreset("coffee_gear")}
            className="px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 text-emerald-950 dark:text-emerald-300 text-xs font-black border-2 border-neutral-900 dark:border-emerald-800 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none active:translate-x-0.5 active:translate-y-0.5"
          >
            Coffee Gear $45
          </button>
        </div>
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
              className={`p-4 rounded-2xl border-2 border-neutral-900 dark:border-slate-800 text-left transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none ${
                isActive ? 'bg-neutral-900 dark:bg-slate-950 text-white' : 'bg-white dark:bg-slate-900 text-neutral-900 dark:text-slate-100 hover:bg-neutral-50 dark:hover:bg-slate-800'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider">
                  {key === 'p10_bearish' ? 'P10 Bearish' : key === 'p50_baseline' ? 'P50 Baseline' : 'P90 Bullish'}
                </span>
                <span className={`text-xs font-black px-2 py-0.5 rounded-full ${
                  isActive ? 'bg-amber-400 text-neutral-950' : 'bg-neutral-100 dark:bg-slate-800 text-neutral-800 dark:text-slate-200'
                }`}>
                  {sc.totalUnits.toLocaleString()} units/mo
                </span>
              </div>
              <div className={`text-lg font-black mt-2 ${isActive ? 'text-amber-400' : 'text-neutral-900 dark:text-white'}`}>
                ${sc.totalRevenue.toLocaleString()} <span className="text-xs font-normal">rev</span>
              </div>
              <div className={`text-[11px] mt-0.5 ${isActive ? 'text-neutral-300' : 'text-neutral-600 dark:text-slate-400'}`}>
                Profit: <strong className={sc.totalContributionProfit >= 0 ? (isActive ? 'text-emerald-400' : 'text-emerald-700 dark:text-emerald-400') : 'text-rose-500'}>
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
        <div className="lg:col-span-5 bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 sm:p-7 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-5">
          <div className="flex items-center justify-between pb-3 border-b-2 border-neutral-900 dark:border-slate-800">
            <h3 className="text-xs font-black uppercase tracking-widest text-neutral-900 dark:text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              Model Assumptions &amp; Inputs
            </h3>
            <span className="text-[10px] font-bold px-2 py-0.5 bg-neutral-100 dark:bg-slate-800 text-neutral-700 dark:text-slate-300 rounded-full border border-neutral-200 dark:border-slate-700">
              User Editable
            </span>
          </div>

          {/* Search Volume & Product Age */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-neutral-900 dark:text-white">Monthly Search Volume</label>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                assumptions.isSearchVolumeObserved ? 'bg-emerald-100 text-emerald-950 border border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800' : 'bg-amber-100 text-amber-950 border border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800'
              }`}>
                {assumptions.isSearchVolumeObserved ? 'Observed (SERP Index)' : 'Estimated (Heuristic)'}
              </span>
            </div>
            <input
              type="number"
              step="500"
              value={assumptions.monthlySearchVolume}
              onChange={(e) => setAssumptions({ ...assumptions, monthlySearchVolume: Number(e.target.value) })}
              className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100"
            />
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-bold text-neutral-900 dark:text-white">Product Age &amp; Lifecycle Phase</label>
            <select
              value={assumptions.productAgeMonths}
              onChange={(e) => setAssumptions({ ...assumptions, productAgeMonths: Number(e.target.value) })}
              className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100"
            >
              <option value={1}>0-3 Months (Launch Phase - Low Rank)</option>
              <option value={4}>3-6 Months (Stabilization Phase)</option>
              <option value={12}>6+ Months (Mature Ranking)</option>
            </select>
          </div>

          {/* Pricing & Costs */}
          <div className="space-y-3 pt-2 border-t border-neutral-200 dark:border-slate-800">
            <h4 className="text-xs font-black uppercase text-neutral-900 dark:text-white">Unit Economics &amp; Pricing</h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Retail Price ($)</label>
                <input
                  type="number"
                  step="0.5"
                  value={assumptions.sellingPrice}
                  onChange={(e) => setAssumptions({ ...assumptions, sellingPrice: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Landed Cost ($)</label>
                <input
                  type="number"
                  step="0.25"
                  value={assumptions.landedCostPerUnit}
                  onChange={(e) => setAssumptions({ ...assumptions, landedCostPerUnit: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Amazon Fees ($)</label>
                <input
                  type="number"
                  step="0.25"
                  value={assumptions.amazonFeesPerUnit}
                  onChange={(e) => setAssumptions({ ...assumptions, amazonFeesPerUnit: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Returns / Other ($)</label>
                <input
                  type="number"
                  step="0.1"
                  value={assumptions.returnAndOtherCostPerUnit}
                  onChange={(e) => setAssumptions({ ...assumptions, returnAndOtherCostPerUnit: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Organic Channel Assumptions */}
          <div className="space-y-3 pt-2 border-t border-neutral-200 dark:border-slate-800">
            <h4 className="text-xs font-black uppercase text-neutral-900 dark:text-white">Organic Channel Assumptions</h4>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] font-bold text-neutral-700 dark:text-slate-300">Click Share %</label>
                <input
                  type="number"
                  step="1"
                  value={assumptions.organicClickSharePct}
                  onChange={(e) => setAssumptions({ ...assumptions, organicClickSharePct: Number(e.target.value) })}
                  className="w-full px-2 py-1.5 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-950 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-neutral-700 dark:text-slate-300">Organic CTR %</label>
                <input
                  type="number"
                  step="0.5"
                  value={assumptions.organicCtrPct}
                  onChange={(e) => setAssumptions({ ...assumptions, organicCtrPct: Number(e.target.value) })}
                  className="w-full px-2 py-1.5 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-950 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-neutral-700 dark:text-slate-300">Organic CVR %</label>
                <input
                  type="number"
                  step="0.5"
                  value={assumptions.organicCvrPct}
                  onChange={(e) => setAssumptions({ ...assumptions, organicCvrPct: Number(e.target.value) })}
                  className="w-full px-2 py-1.5 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-950 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Paid Channel Assumptions */}
          <div className="space-y-3 pt-2 border-t border-neutral-200 dark:border-slate-800">
            <h4 className="text-xs font-black uppercase text-neutral-900 dark:text-white">Paid (PPC) Channel Assumptions</h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">PPC Click Share %</label>
                <input
                  type="number"
                  step="1"
                  value={assumptions.paidClickSharePct}
                  onChange={(e) => setAssumptions({ ...assumptions, paidClickSharePct: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Target CPC ($)</label>
                <input
                  type="number"
                  step="0.05"
                  value={assumptions.targetCpc}
                  onChange={(e) => setAssumptions({ ...assumptions, targetCpc: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Historical Calibration Hook */}
          <div className="space-y-2 pt-2 border-t border-neutral-200 dark:border-slate-800">
            <label className="block text-xs font-bold text-neutral-900 dark:text-white">Historical Calibration Multiplier</label>
            <input
              type="number"
              step="0.05"
              value={assumptions.historicalCalibrationFactor}
              onChange={(e) => setAssumptions({ ...assumptions, historicalCalibrationFactor: Number(e.target.value) })}
              className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100"
            />
            <p className="text-[10px] text-neutral-500 dark:text-slate-400 italic">
              Calibrates baseline model against imported seller actuals or historical ad reports.
            </p>
          </div>

        </div>

        {/* Right Column: Transparent Funnel Stages & Outputs */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Active Scenario Funnel Overview */}
          <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 sm:p-7 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-5">
            <div className="flex items-center justify-between pb-3 border-b-2 border-neutral-900 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-black uppercase tracking-wider text-neutral-900 dark:text-white">
                  {activeScenario.label}
                </h3>
                <p className="text-[11px] text-neutral-600 dark:text-slate-400 mt-0.5">
                  Lifecycle Phase: <strong className="text-neutral-900 dark:text-white">{activeScenario.lifecyclePhase}</strong>
                </p>
              </div>
              <span className="text-xs font-black px-2.5 py-1 bg-amber-100 text-amber-950 border border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800 rounded-xl">
                {activeScenario.metadataTags.searchVolumeSource}
              </span>
            </div>

            {/* Funnel KPI Summary Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 bg-neutral-50 dark:bg-slate-950 rounded-2xl border border-neutral-200 dark:border-slate-800">
                <span className="text-[10px] font-bold text-neutral-500 dark:text-slate-400 block uppercase">Total Units</span>
                <span className="text-lg font-black text-neutral-900 dark:text-white">{activeScenario.totalUnits.toLocaleString()}</span>
              </div>
              <div className="p-3 bg-neutral-50 dark:bg-slate-950 rounded-2xl border border-neutral-200 dark:border-slate-800">
                <span className="text-[10px] font-bold text-neutral-500 dark:text-slate-400 block uppercase">Total Revenue</span>
                <span className="text-lg font-black text-neutral-900 dark:text-white">${activeScenario.totalRevenue.toLocaleString()}</span>
              </div>
              <div className="p-3 bg-neutral-50 dark:bg-slate-950 rounded-2xl border border-neutral-200 dark:border-slate-800">
                <span className="text-[10px] font-bold text-neutral-500 dark:text-slate-400 block uppercase">Contribution Profit</span>
                <span className={`text-lg font-black ${activeScenario.totalContributionProfit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  ${activeScenario.totalContributionProfit.toLocaleString()}
                </span>
              </div>
              <div className="p-3 bg-neutral-50 dark:bg-slate-950 rounded-2xl border border-neutral-200 dark:border-slate-800">
                <span className="text-[10px] font-bold text-neutral-500 dark:text-slate-400 block uppercase">Net Margin / TACOS</span>
                <span className="text-sm font-black text-neutral-900 dark:text-white">{activeScenario.netMarginPct}% / {activeScenario.tacosPct}%</span>
              </div>
            </div>

            {/* Transparent Funnel Stages Breakdown (Organic vs Paid) */}
            <div className="space-y-3">
              <h4 className="text-xs font-black uppercase tracking-wider text-neutral-900 dark:text-white">
                Transparent Funnel Stages (Searches &rarr; Clicks &rarr; Units &rarr; Profit)
              </h4>

              {/* Organic Channel Row */}
              <div className="p-3.5 bg-emerald-50/70 dark:bg-emerald-950/40 border-2 border-emerald-900 dark:border-emerald-800 rounded-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-emerald-950 dark:text-emerald-300 uppercase flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
                    Organic Channel
                  </span>
                  <span className="text-xs font-bold text-emerald-900 dark:text-emerald-300">
                    {activeScenario.organic.units} units (${activeScenario.organic.revenue.toLocaleString()} rev)
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2 text-[11px] text-emerald-950 dark:text-emerald-300 font-medium">
                  <div>Searches: <strong>{activeScenario.organic.searchVolume.toLocaleString()}</strong></div>
                  <div>Click Share: <strong>{activeScenario.organic.clickSharePct}%</strong></div>
                  <div>CTR: <strong>{activeScenario.organic.ctrPct}%</strong> ({activeScenario.organic.clicks.toLocaleString()} clicks)</div>
                  <div>CVR: <strong>{activeScenario.organic.cvrPct}%</strong></div>
                </div>
              </div>

              {/* Paid Channel Row */}
              <div className="p-3.5 bg-indigo-50/70 dark:bg-indigo-950/40 border-2 border-indigo-900 dark:border-indigo-800 rounded-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-indigo-950 dark:text-indigo-300 uppercase flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-indigo-500" />
                    Paid PPC Channel
                  </span>
                  <span className="text-xs font-bold text-indigo-900 dark:text-indigo-300">
                    {activeScenario.paid.units} units (${activeScenario.paid.revenue.toLocaleString()} rev) • Ad Spend: ${activeScenario.paid.adSpend.toLocaleString()}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-2 text-[11px] text-indigo-950 dark:text-indigo-300 font-medium">
                  <div>Searches: <strong>{activeScenario.paid.searchVolume.toLocaleString()}</strong></div>
                  <div>Click Share: <strong>{activeScenario.paid.clickSharePct}%</strong></div>
                  <div>CTR: <strong>{activeScenario.paid.ctrPct}%</strong> ({activeScenario.paid.clicks.toLocaleString()} clicks)</div>
                  <div>CVR: <strong>{activeScenario.paid.cvrPct}%</strong></div>
                </div>
              </div>
            </div>

            {/* Break-Even PPC & Thresholds */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-neutral-200 dark:border-slate-800 text-xs">
              <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-2xl border border-amber-300 dark:border-amber-800">
                <span className="text-[10px] font-bold text-amber-900 dark:text-amber-300 block uppercase">Break-Even CPC</span>
                <span className="text-base font-black text-amber-950 dark:text-amber-200">${analysis.breakEvenCpc.toFixed(2)}</span>
              </div>
              <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-2xl border border-amber-300 dark:border-amber-800">
                <span className="text-[10px] font-bold text-amber-900 dark:text-amber-300 block uppercase">Max Allowable CPC (85%)</span>
                <span className="text-base font-black text-amber-950 dark:text-amber-200">${analysis.maxAllowableCpc.toFixed(2)}</span>
              </div>
              <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-2xl border border-amber-300 dark:border-amber-800">
                <span className="text-[10px] font-bold text-amber-900 dark:text-amber-300 block uppercase">Break-Even CVR</span>
                <span className="text-base font-black text-amber-950 dark:text-amber-200">{analysis.breakEvenConversionRatePct}%</span>
              </div>
            </div>

          </div>

          {/* Observed vs Assumption Legend */}
          <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-3">
            <h4 className="text-xs font-black uppercase tracking-wider text-neutral-900 dark:text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Provenance: Observed Data vs. Model Assumptions
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-2xl border border-emerald-200 dark:border-emerald-800 space-y-1">
                <span className="font-bold text-emerald-950 dark:text-emerald-300 block">🟢 Observed Data Streams</span>
                <p className="text-[11px] text-emerald-900 dark:text-emerald-200">
                  Monthly search volume, SFR ranking, and competitor review counts are pulled directly from verified SERP index snapshots.
                </p>
              </div>
              <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-2xl border border-amber-200 dark:border-amber-800 space-y-1">
                <span className="font-bold text-amber-950 dark:text-amber-300 block">🟡 Model Assumptions</span>
                <p className="text-[11px] text-amber-900 dark:text-amber-200">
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
