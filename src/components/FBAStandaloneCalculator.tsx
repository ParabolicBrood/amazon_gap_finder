// src/components/FBAStandaloneCalculator.tsx
import React, { useState } from "react";
import { 
  Calculator, 
  RotateCcw,
  Package,
  AlertTriangle,
  Sliders,
  BarChart3
} from "lucide-react";
import { 
  generateUnitEconomicsAnalysis, 
  UnitEconomicsAssumptions, 
  FEE_SCHEDULE_VERSION 
} from "../services/unitEconomicsEngine";

export const FBAStandaloneCalculator: React.FC = () => {
  const [assumptions, setAssumptions] = useState<UnitEconomicsAssumptions>({
    productTitle: "Silicone Puck Screen Holder",
    category: "Home & Kitchen",
    marketplace: "US",
    currency: "USD",
    retailPrice: 29.99,
    discountOrCouponPct: 5,
    cogsFOB: 4.50,
    inspectionRatePerUnit: 0.20,
    defectScrapAllowancePct: 2.0,
    packagingCost: 0.35,
    prepFee: 0.15,
    weightLbs: 0.85,
    dimensions: { length: 9, width: 6, height: 2.5 },
    inboundShippingRatePerLb: 2.20,
    dutyTariffPct: 7.5,
    inboundPlacementFee: 0.30,
    referralFeePct: 15.0,
    monthlyStorageFeePerUnit: 0.18,
    removalDisposalBufferPerUnit: 0.05,
    returnRatePct: 3.5,
    returnProcessingCost: 1.50,
    targetPpcCpc: 0.85,
    targetConversionRatePct: 12.0,
    targetTacosPct: 10.0,
    inventoryFinancingInterestPct: 8.0,
    initialOrderQty: 500,
    monthlySalesVolume: 600,
    sourceLabel: "Verified Supplier Quotation + Amazon FBA Schedule v2026.1",
    freshnessTimestamp: Date.now(),
    confidence: "High"
  });

  const [activeTab, setActiveTab] = useState<'base' | 'conservative' | 'optimistic'>('base');

  const analysis = generateUnitEconomicsAnalysis(assumptions);
  const activeScenario = analysis.scenarios[activeTab];

  const resetDefaults = () => {
    setAssumptions({
      productTitle: "Silicone Puck Screen Holder",
      category: "Home & Kitchen",
      marketplace: "US",
      currency: "USD",
      retailPrice: 29.99,
      discountOrCouponPct: 5,
      cogsFOB: 4.50,
      inspectionRatePerUnit: 0.20,
      defectScrapAllowancePct: 2.0,
      packagingCost: 0.35,
      prepFee: 0.15,
      weightLbs: 0.85,
      dimensions: { length: 9, width: 6, height: 2.5 },
      inboundShippingRatePerLb: 2.20,
      dutyTariffPct: 7.5,
      inboundPlacementFee: 0.30,
      referralFeePct: 15.0,
      monthlyStorageFeePerUnit: 0.18,
      removalDisposalBufferPerUnit: 0.05,
      returnRatePct: 3.5,
      returnProcessingCost: 1.50,
      targetPpcCpc: 0.85,
      targetConversionRatePct: 12.0,
      targetTacosPct: 10.0,
      inventoryFinancingInterestPct: 8.0,
      initialOrderQty: 500,
      monthlySalesVolume: 600,
      sourceLabel: "Verified Supplier Quotation + Amazon FBA Schedule v2026.1",
      freshnessTimestamp: Date.now(),
      confidence: "High"
    });
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-400 text-neutral-950 flex items-center justify-center font-black shrink-0 border-2 border-neutral-900 dark:border-slate-800 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
            <Calculator className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl sm:text-2xl font-black text-neutral-900 dark:text-white tracking-tight">
                Unit-Economics Scenario Planner
              </h2>
              <span className="text-[10px] font-bold px-2 py-0.5 bg-amber-100 text-amber-950 border border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800 rounded-full">
                {FEE_SCHEDULE_VERSION}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-neutral-600 dark:text-slate-400 mt-1 leading-relaxed font-medium">
              Transparent multi-scenario profit model with editable FOB, freight, Amazon fees, PPC acquisition targets, and sensitivity drivers.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={resetDefaults}
          aria-label="Reset unit economics model assumptions to default values"
          className="p-2.5 rounded-2xl bg-neutral-100 dark:bg-slate-800 hover:bg-neutral-200 dark:hover:bg-slate-700 text-neutral-900 dark:text-slate-100 text-xs font-black uppercase border-2 border-neutral-900 dark:border-slate-700 flex items-center gap-1.5 transition-colors shrink-0 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Defaults</span>
        </button>
      </div>

      {/* Scenario Selector Tabs */}
      <div role="tablist" aria-label="Profit scenario selector" className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {(['conservative', 'base', 'optimistic'] as const).map((tabKey) => {
          const sc = analysis.scenarios[tabKey];
          const isActive = activeTab === tabKey;
          return (
            <button
              key={tabKey}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-label={`${tabKey} profit scenario`}
              onClick={() => setActiveTab(tabKey)}
              className={`p-4 rounded-2xl border-2 border-neutral-900 dark:border-slate-800 text-left transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none ${
                isActive ? 'bg-neutral-900 dark:bg-slate-950 text-white' : 'bg-white dark:bg-slate-900 text-neutral-900 dark:text-slate-100 hover:bg-neutral-50 dark:hover:bg-slate-800'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider">
                  {tabKey} case
                </span>
                <span className={`text-xs font-black px-2 py-0.5 rounded-full ${
                  isActive ? 'bg-amber-400 text-neutral-950' : 'bg-neutral-100 dark:bg-slate-800 text-neutral-800 dark:text-slate-200'
                }`}>
                  ${sc.contributionProfitPerUnit.toFixed(2)}/unit
                </span>
              </div>
              <div className={`text-lg font-black mt-2 ${isActive ? 'text-amber-400' : 'text-neutral-900 dark:text-white'}`}>
                ${sc.monthlyProfit.toLocaleString()}/mo
              </div>
              <div className={`text-[11px] mt-0.5 ${isActive ? 'text-neutral-300' : 'text-neutral-600 dark:text-slate-400'}`}>
                {sc.marginPct}% margin • {sc.roiPct}% ROI
              </div>
            </button>
          );
        })}
      </div>

      {/* Main Workspace Grid: Editable Inputs (Left) & Scenario Outputs (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Editable Assumptions */}
        <div className="lg:col-span-6 bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 sm:p-7 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-6">
          <div className="flex items-center justify-between pb-3 border-b-2 border-neutral-900 dark:border-slate-800">
            <h3 className="text-xs font-black uppercase tracking-widest text-neutral-900 dark:text-white flex items-center gap-2">
              <Sliders className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              Editable Model Assumptions
            </h3>
            <span className="text-[10px] font-bold text-neutral-500 dark:text-slate-400 bg-neutral-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
              Source: {assumptions.sourceLabel}
            </span>
          </div>

          {/* Product & Pricing */}
          <div className="space-y-3">
            <h4 className="text-xs font-black text-neutral-900 dark:text-white uppercase">1. Pricing & Discounts</h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="fba-retail-price" className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Retail Price ($)</label>
                <input
                  id="fba-retail-price"
                  type="number"
                  step="0.5"
                  value={assumptions.retailPrice}
                  onChange={(e) => setAssumptions({ ...assumptions, retailPrice: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none"
                />
              </div>
              <div>
                <label htmlFor="fba-discount-pct" className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Coupon / Discount %</label>
                <input
                  id="fba-discount-pct"
                  type="number"
                  step="1"
                  value={assumptions.discountOrCouponPct}
                  onChange={(e) => setAssumptions({ ...assumptions, discountOrCouponPct: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Sourcing & Production */}
          <div className="space-y-3">
            <h4 className="text-xs font-black text-neutral-900 dark:text-white uppercase">2. Sourcing, FOB & Packaging</h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="fba-cogs-fob" className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">COGS / FOB ($)</label>
                <input
                  id="fba-cogs-fob"
                  type="number"
                  step="0.1"
                  value={assumptions.cogsFOB}
                  onChange={(e) => setAssumptions({ ...assumptions, cogsFOB: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none"
                />
              </div>
              <div>
                <label htmlFor="fba-defect-scrap-pct" className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Inspection & Defect %</label>
                <input
                  id="fba-defect-scrap-pct"
                  type="number"
                  step="0.5"
                  value={assumptions.defectScrapAllowancePct}
                  onChange={(e) => setAssumptions({ ...assumptions, defectScrapAllowancePct: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none"
                />
              </div>
              <div>
                <label htmlFor="fba-packaging-cost" className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Packaging ($)</label>
                <input
                  id="fba-packaging-cost"
                  type="number"
                  step="0.05"
                  value={assumptions.packagingCost}
                  onChange={(e) => setAssumptions({ ...assumptions, packagingCost: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none"
                />
              </div>
              <div>
                <label htmlFor="fba-prep-fee" className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Prep Fee ($)</label>
                <input
                  id="fba-prep-fee"
                  type="number"
                  step="0.05"
                  value={assumptions.prepFee}
                  onChange={(e) => setAssumptions({ ...assumptions, prepFee: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Freight, Dimensions & Storage Season */}
          <div className="space-y-3">
            <h4 className="text-xs font-black text-neutral-900 dark:text-white uppercase">3. Freight, Dimensions &amp; Storage Season</h4>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="fba-weight-lbs" className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Weight (lbs)</label>
                <input
                  id="fba-weight-lbs"
                  type="number"
                  step="0.05"
                  value={assumptions.weightLbs}
                  onChange={(e) => setAssumptions({ ...assumptions, weightLbs: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none"
                />
              </div>
              <div>
                <label htmlFor="fba-freight-rate" className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Freight Rate ($/lb)</label>
                <input
                  id="fba-freight-rate"
                  type="number"
                  step="0.1"
                  value={assumptions.inboundShippingRatePerLb}
                  onChange={(e) => setAssumptions({ ...assumptions, inboundShippingRatePerLb: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none"
                />
              </div>
              <div>
                <label htmlFor="fba-duty-tariff-pct" className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Duty / Tariff %</label>
                <input
                  id="fba-duty-tariff-pct"
                  type="number"
                  step="0.5"
                  value={assumptions.dutyTariffPct}
                  onChange={(e) => setAssumptions({ ...assumptions, dutyTariffPct: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none"
                />
              </div>
            </div>

            {/* Package Dimensions */}
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label htmlFor="fba-length-in" className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Length (in)</label>
                <input
                  id="fba-length-in"
                  type="number"
                  step="0.5"
                  value={assumptions.dimensions.length}
                  onChange={(e) => setAssumptions({ ...assumptions, dimensions: { ...assumptions.dimensions, length: Number(e.target.value) } })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none"
                />
              </div>
              <div>
                <label htmlFor="fba-width-in" className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Width (in)</label>
                <input
                  id="fba-width-in"
                  type="number"
                  step="0.5"
                  value={assumptions.dimensions.width}
                  onChange={(e) => setAssumptions({ ...assumptions, dimensions: { ...assumptions.dimensions, width: Number(e.target.value) } })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none"
                />
              </div>
              <div>
                <label htmlFor="fba-height-in" className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Height (in)</label>
                <input
                  id="fba-height-in"
                  type="number"
                  step="0.5"
                  value={assumptions.dimensions.height}
                  onChange={(e) => setAssumptions({ ...assumptions, dimensions: { ...assumptions.dimensions, height: Number(e.target.value) } })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none"
                />
              </div>
            </div>

            {/* Storage Season Selector */}
            <div>
              <span id="fba-storage-season-label" className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300 mb-1">Storage Season Rate</span>
              <div role="tablist" aria-labelledby="fba-storage-season-label" className="grid grid-cols-3 gap-2">
                {[
                  { key: 'standard', label: 'Jan–Sep Standard' },
                  { key: 'q4', label: 'Q4 Peak (Oct–Dec)' },
                  { key: 'blended', label: 'Blended Annual' }
                ].map(seasonOpt => {
                  const isSeasonActive = (assumptions.storageSeason || 'standard') === seasonOpt.key;
                  return (
                    <button
                      key={seasonOpt.key}
                      type="button"
                      role="tab"
                      aria-selected={isSeasonActive}
                      aria-label={`Set storage season rate to ${seasonOpt.label}`}
                      onClick={() => setAssumptions({ ...assumptions, storageSeason: seasonOpt.key as 'standard' | 'q4' | 'blended' })}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold border-2 transition-all focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none ${
                        isSeasonActive
                          ? 'bg-neutral-900 text-white border-neutral-900 dark:bg-amber-400 dark:text-neutral-950 dark:border-amber-400 font-black'
                          : 'bg-neutral-50 text-neutral-700 border-neutral-200 dark:bg-slate-950 dark:text-slate-300 dark:border-slate-800'
                      }`}
                    >
                      {seasonOpt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* PPC & Conversion */}
          <div className="space-y-3">
            <h4 className="text-xs font-black text-neutral-900 dark:text-white uppercase">4. PPC & Conversion Targets</h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="fba-target-cpc" className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Target CPC ($)</label>
                <input
                  id="fba-target-cpc"
                  type="number"
                  step="0.05"
                  value={assumptions.targetPpcCpc}
                  onChange={(e) => setAssumptions({ ...assumptions, targetPpcCpc: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none"
                />
              </div>
              <div>
                <label htmlFor="fba-conversion-rate-pct" className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Conversion Rate %</label>
                <input
                  id="fba-conversion-rate-pct"
                  type="number"
                  step="0.5"
                  value={assumptions.targetConversionRatePct}
                  onChange={(e) => setAssumptions({ ...assumptions, targetConversionRatePct: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Volume & Cash Flow */}
          <div className="space-y-3">
            <h4 className="text-xs font-black text-neutral-900 dark:text-white uppercase">5. Volume & Order Size</h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="fba-monthly-volume" className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Monthly Volume (units)</label>
                <input
                  id="fba-monthly-volume"
                  type="number"
                  step="50"
                  value={assumptions.monthlySalesVolume}
                  onChange={(e) => setAssumptions({ ...assumptions, monthlySalesVolume: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none"
                />
              </div>
              <div>
                <label htmlFor="fba-initial-order-qty" className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Initial Order Qty</label>
                <input
                  id="fba-initial-order-qty"
                  type="number"
                  step="50"
                  value={assumptions.initialOrderQty}
                  onChange={(e) => setAssumptions({ ...assumptions, initialOrderQty: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Right Column: Transparent Scenario Breakdown & Sensitivity */}
        <div className="lg:col-span-6 space-y-6">
          
          {/* Active Scenario Card */}
          <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 sm:p-7 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-5">
            <div className="flex items-center justify-between pb-3 border-b-2 border-neutral-900 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-black uppercase tracking-wider text-neutral-900 dark:text-white">
                  {activeScenario.label}
                </h3>
                <p className="text-[11px] text-neutral-600 dark:text-slate-400 mt-0.5">
                  Effective Realized Price: <strong className="text-neutral-900 dark:text-white">${activeScenario.effectivePrice.toFixed(2)}</strong> (after discounts)
                </p>
              </div>
              <span className={`text-xs font-black px-2.5 py-1 rounded-xl border-2 ${
                activeScenario.contributionProfitPerUnit > 0 
                  ? 'bg-emerald-100 text-emerald-950 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                  : 'bg-rose-100 text-rose-950 border-rose-300 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800'
              }`}>
                {activeScenario.contributionProfitPerUnit > 0 ? 'PROFITABLE' : 'UNPROFITABLE'}
              </span>
            </div>

            {/* Key Financial Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 bg-neutral-50 dark:bg-slate-950 rounded-2xl border border-neutral-200 dark:border-slate-800">
                <span className="text-[10px] font-bold text-neutral-500 dark:text-slate-400 block uppercase">Contribution / Unit</span>
                <span className={`text-lg font-black ${activeScenario.contributionProfitPerUnit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  ${activeScenario.contributionProfitPerUnit.toFixed(2)}
                </span>
              </div>
              <div className="p-3 bg-neutral-50 dark:bg-slate-950 rounded-2xl border border-neutral-200 dark:border-slate-800">
                <span className="text-[10px] font-bold text-neutral-500 dark:text-slate-400 block uppercase">Net Margin</span>
                <span className="text-lg font-black text-neutral-900 dark:text-white">{activeScenario.marginPct}%</span>
              </div>
              <div className="p-3 bg-neutral-50 dark:bg-slate-950 rounded-2xl border border-neutral-200 dark:border-slate-800">
                <span className="text-[10px] font-bold text-neutral-500 dark:text-slate-400 block uppercase">ROI on Landed</span>
                <span className="text-lg font-black text-neutral-900 dark:text-white">{activeScenario.roiPct}%</span>
              </div>
              <div className="p-3 bg-neutral-50 dark:bg-slate-950 rounded-2xl border border-neutral-200 dark:border-slate-800">
                <span className="text-[10px] font-bold text-neutral-500 dark:text-slate-400 block uppercase">Monthly Profit</span>
                <span className={`text-lg font-black ${activeScenario.monthlyProfit >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                  ${activeScenario.monthlyProfit.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Cost Component Breakdown */}
            <div className="space-y-2">
              <h4 className="text-xs font-black text-neutral-900 dark:text-white uppercase">Unit Cost &amp; Fee Breakdown</h4>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between p-2 bg-neutral-50 dark:bg-slate-950 rounded-xl border border-neutral-200 dark:border-slate-800">
                  <span className="text-neutral-700 dark:text-slate-300">Factory COGS + Packaging + Prep</span>
                  <strong className="text-neutral-900 dark:text-white">${activeScenario.cogsTotal.toFixed(2)}</strong>
                </div>
                <div className="flex justify-between p-2 bg-neutral-50 dark:bg-slate-950 rounded-xl border border-neutral-200 dark:border-slate-800">
                  <span className="text-neutral-700 dark:text-slate-300">Inbound Freight, Tariff &amp; Placement</span>
                  <strong className="text-neutral-900 dark:text-white">${activeScenario.logisticsTotal.toFixed(2)}</strong>
                </div>
                <div className="flex justify-between p-2 bg-neutral-50 dark:bg-slate-950 rounded-xl border border-neutral-200 dark:border-slate-800">
                  <span className="text-neutral-700 dark:text-slate-300">Amazon Referral (15%) &amp; FBA Pick/Pack</span>
                  <strong className="text-neutral-900 dark:text-white">${activeScenario.amazonFeesTotal.toFixed(2)}</strong>
                </div>
                <div className="flex justify-between p-2 bg-neutral-50 dark:bg-slate-950 rounded-xl border border-neutral-200 dark:border-slate-800">
                  <span className="text-neutral-700 dark:text-slate-300">PPC Advertising Acquisition Cost</span>
                  <strong className="text-neutral-900 dark:text-white">${activeScenario.ppcCostTotal.toFixed(2)}</strong>
                </div>
                <div className="flex justify-between p-2 bg-neutral-50 dark:bg-slate-950 rounded-xl border border-neutral-200 dark:border-slate-800">
                  <span className="text-neutral-700 dark:text-slate-300">Returns, Refunds &amp; Financing Cost</span>
                  <strong className="text-neutral-900 dark:text-white">${(activeScenario.returnsCostTotal + activeScenario.financingCostTotal).toFixed(2)}</strong>
                </div>
                <div className="flex justify-between p-2.5 bg-neutral-900 dark:bg-slate-950 text-white border border-neutral-900 dark:border-slate-800 rounded-xl font-black">
                  <span>Total Landed &amp; Operational Cost</span>
                  <span>${activeScenario.totalCostPerUnit.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Break-Even & Cash Required */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-neutral-200 dark:border-slate-800">
              <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-2xl border border-amber-200 dark:border-amber-800">
                <span className="text-[10px] font-bold text-amber-900 dark:text-amber-300 block uppercase">Break-Even Price</span>
                <span className="text-base font-black text-amber-950 dark:text-amber-200">${activeScenario.breakEvenSellingPrice.toFixed(2)}</span>
              </div>
              <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-2xl border border-amber-200 dark:border-amber-800">
                <span className="text-[10px] font-bold text-amber-900 dark:text-amber-300 block uppercase">Break-Even CPC</span>
                <span className="text-base font-black text-amber-950 dark:text-amber-200">${activeScenario.breakEvenCpc.toFixed(2)}</span>
              </div>
              <div className="p-3 bg-amber-50 dark:bg-amber-950/40 rounded-2xl border border-amber-200 dark:border-amber-800">
                <span className="text-[10px] font-bold text-amber-900 dark:text-amber-300 block uppercase">Initial Order Cash</span>
                <span className="text-base font-black text-amber-950 dark:text-amber-200">${activeScenario.cashRequiredForInitialOrder.toLocaleString()}</span>
              </div>
            </div>
          </div>

          {/* Seasonal Storage & Aged Inventory Risk Forecaster */}
          <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 sm:p-7 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-4">
            <h3 className="text-xs font-black uppercase tracking-widest text-neutral-900 dark:text-white flex items-center gap-2">
              <Package className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              Seasonal Storage &amp; Aged Inventory Risk Forecaster
            </h3>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-neutral-50 dark:bg-slate-950 rounded-2xl border border-neutral-200 dark:border-slate-800 space-y-2">
                <div className="flex justify-between items-center font-bold">
                  <span className="text-neutral-700 dark:text-slate-300">Package Volume: {activeScenario.storageFeeBreakdown.cubicFeet} cu. ft.</span>
                  <span className="text-neutral-900 dark:text-white px-2 py-0.5 bg-neutral-200 dark:bg-slate-800 rounded-md text-[10px] uppercase font-black">
                    {activeScenario.storageFeeBreakdown.tierName}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center pt-1 border-t border-neutral-200 dark:border-slate-800">
                  <div className="p-2 bg-white dark:bg-slate-900 rounded-xl border border-neutral-200 dark:border-slate-800">
                    <div className="text-[10px] font-bold text-neutral-500 dark:text-slate-400">Jan–Sep Standard</div>
                    <div className="font-black text-neutral-900 dark:text-white mt-0.5">${activeScenario.storageFeeBreakdown.monthlyStorageFeeNormal.toFixed(2)}/unit</div>
                  </div>
                  <div className="p-2 bg-amber-50 dark:bg-amber-950/40 rounded-xl border border-amber-300 dark:border-amber-800">
                    <div className="text-[10px] font-bold text-amber-900 dark:text-amber-300">Q4 Peak (Oct–Dec)</div>
                    <div className="font-black text-amber-950 dark:text-amber-200 mt-0.5">${activeScenario.storageFeeBreakdown.monthlyStorageFeeQ4.toFixed(2)}/unit</div>
                  </div>
                  <div className="p-2 bg-white dark:bg-slate-900 rounded-xl border border-neutral-200 dark:border-slate-800">
                    <div className="text-[10px] font-bold text-neutral-500 dark:text-slate-400">Blended Annual</div>
                    <div className="font-black text-neutral-900 dark:text-white mt-0.5">${activeScenario.storageFeeBreakdown.monthlyStorageFeeBlended.toFixed(2)}/unit</div>
                  </div>
                </div>
              </div>

              {/* Aged Inventory Risk Surcharges */}
              <div className="space-y-1.5 pt-1">
                <span className="text-[11px] font-black uppercase tracking-wider text-rose-600 dark:text-rose-400 flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  Aged Inventory Surcharge Risk (LTSF)
                </span>
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="p-2 bg-rose-50/50 dark:bg-rose-950/20 rounded-xl border border-rose-200 dark:border-rose-900/50">
                    <div className="text-[10px] font-bold text-rose-800 dark:text-rose-300">181–270 Days</div>
                    <div className="font-black text-rose-950 dark:text-rose-200 mt-0.5">${activeScenario.agedInventoryRiskForecast.day181To270SurchargePerUnit.toFixed(2)}/unit</div>
                  </div>
                  <div className="p-2 bg-rose-50 dark:bg-rose-950/40 rounded-xl border border-rose-300 dark:border-rose-800">
                    <div className="text-[10px] font-bold text-rose-800 dark:text-rose-300">271–365 Days</div>
                    <div className="font-black text-rose-950 dark:text-rose-200 mt-0.5">${activeScenario.agedInventoryRiskForecast.day271To365SurchargePerUnit.toFixed(2)}/unit</div>
                  </div>
                  <div className="p-2 bg-rose-100 dark:bg-rose-900/60 rounded-xl border border-rose-400 dark:border-rose-700">
                    <div className="text-[10px] font-bold text-rose-900 dark:text-rose-200">365+ Days</div>
                    <div className="font-black text-rose-950 dark:text-white mt-0.5">${activeScenario.agedInventoryRiskForecast.day365PlusSurchargePerUnit.toFixed(2)}/unit</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Sensitivity Analysis Ranking */}
          <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 sm:p-7 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-4">
            <h3 className="text-xs font-black uppercase tracking-widest text-neutral-900 dark:text-white flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Profit Sensitivity Analysis (Largest Profit Drivers)
            </h3>
            <p className="text-xs text-neutral-600 dark:text-slate-400">
              Ranked impact on monthly profit when each parameter increases by +10%:
            </p>

            <div className="space-y-2 text-xs">
              {analysis.sensitivityDrivers.map((driver) => (
                <div key={driver.parameterName} className="p-3 bg-neutral-50 dark:bg-slate-950 rounded-xl border border-neutral-200 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="w-6 h-6 rounded-lg bg-neutral-900 dark:bg-slate-800 text-white flex items-center justify-center font-black text-[11px]">
                      #{driver.sensitivityRank}
                    </span>
                    <span className="font-bold text-neutral-900 dark:text-slate-100">{driver.parameterName}</span>
                  </div>
                  <span className={`font-black ${driver.impactOnMonthlyProfitByPlus10Pct >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
                    {driver.impactOnMonthlyProfitByPlus10Pct >= 0 ? '+' : ''}${driver.impactOnMonthlyProfitByPlus10Pct.toLocaleString()} / mo
                  </span>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>

    </div>
  );
};
