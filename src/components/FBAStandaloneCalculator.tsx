// src/components/FBAStandaloneCalculator.tsx
import React, { useState } from "react";
import { 
  Calculator, 
  DollarSign, 
  TrendingUp, 
  Package, 
  Scale, 
  Layers, 
  RotateCcw,
  Sparkles,
  Info,
  ShieldCheck,
  AlertTriangle,
  Sliders,
  BarChart3,
  CheckCircle2
} from "lucide-react";
import { 
  generateUnitEconomicsAnalysis, 
  UnitEconomicsAssumptions, 
  FEE_SCHEDULE_VERSION,
  getMarketplaceConfig
} from "../services/unitEconomicsEngine";
import { formatCurrency } from "../utils/sanitizeText";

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

  const mktConfig = getMarketplaceConfig(assumptions.marketplace);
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
          onClick={resetDefaults}
          className="p-2.5 rounded-2xl bg-neutral-100 dark:bg-slate-800 hover:bg-neutral-200 dark:hover:bg-slate-700 text-neutral-900 dark:text-slate-100 text-xs font-black uppercase border-2 border-neutral-900 dark:border-slate-700 flex items-center gap-1.5 transition-colors shrink-0 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Defaults</span>
        </button>
      </div>

      {/* Scenario Selector Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {(['conservative', 'base', 'optimistic'] as const).map((tabKey) => {
          const sc = analysis.scenarios[tabKey];
          const isActive = activeTab === tabKey;
          return (
            <button
              key={tabKey}
              onClick={() => setActiveTab(tabKey)}
              className={`p-4 rounded-2xl border-2 border-neutral-900 dark:border-slate-800 text-left transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none ${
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
                  {formatCurrency(sc.contributionProfitPerUnit, "N/A", assumptions.marketplace)}/unit
                </span>
              </div>
              <div className={`text-lg font-black mt-2 ${isActive ? 'text-amber-400' : 'text-neutral-900 dark:text-white'}`}>
                {formatCurrency(sc.monthlyProfit, "N/A", assumptions.marketplace)}/mo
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

          {/* Marketplace & Pricing */}
          <div className="space-y-3">
            <h4 className="text-xs font-black text-neutral-900 dark:text-white uppercase">1. Marketplace &amp; Pricing</h4>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Marketplace</label>
                <select
                  value={assumptions.marketplace}
                  onChange={(e) => setAssumptions({ ...assumptions, marketplace: e.target.value, currency: getMarketplaceConfig(e.target.value).currency })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100 cursor-pointer"
                >
                  <option value="US">🇺🇸 US (USD)</option>
                  <option value="UK">🇬🇧 UK (GBP)</option>
                  <option value="DE">🇩🇪 DE (EUR)</option>
                  <option value="CA">🇨🇦 CA (CAD)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Retail Price ({mktConfig.currencySymbol})</label>
                <input
                  type="number"
                  step="0.5"
                  value={assumptions.retailPrice}
                  onChange={(e) => setAssumptions({ ...assumptions, retailPrice: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Coupon / Discount %</label>
                <input
                  type="number"
                  step="1"
                  value={assumptions.discountOrCouponPct}
                  onChange={(e) => setAssumptions({ ...assumptions, discountOrCouponPct: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Sourcing & Production */}
          <div className="space-y-3">
            <h4 className="text-xs font-black text-neutral-900 dark:text-white uppercase">2. Sourcing, FOB & Packaging</h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">COGS / FOB ($)</label>
                <input
                  type="number"
                  step="0.1"
                  value={assumptions.cogsFOB}
                  onChange={(e) => setAssumptions({ ...assumptions, cogsFOB: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Inspection & Defect %</label>
                <input
                  type="number"
                  step="0.5"
                  value={assumptions.defectScrapAllowancePct}
                  onChange={(e) => setAssumptions({ ...assumptions, defectScrapAllowancePct: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Packaging ($)</label>
                <input
                  type="number"
                  step="0.05"
                  value={assumptions.packagingCost}
                  onChange={(e) => setAssumptions({ ...assumptions, packagingCost: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Prep Fee ($)</label>
                <input
                  type="number"
                  step="0.05"
                  value={assumptions.prepFee}
                  onChange={(e) => setAssumptions({ ...assumptions, prepFee: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Freight & Logistics */}
          <div className="space-y-3">
            <h4 className="text-xs font-black text-neutral-900 dark:text-white uppercase">3. Freight, Weight & Tariffs</h4>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Weight (lbs)</label>
                <input
                  type="number"
                  step="0.05"
                  value={assumptions.weightLbs}
                  onChange={(e) => setAssumptions({ ...assumptions, weightLbs: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Freight Rate ($/lb)</label>
                <input
                  type="number"
                  step="0.1"
                  value={assumptions.inboundShippingRatePerLb}
                  onChange={(e) => setAssumptions({ ...assumptions, inboundShippingRatePerLb: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Duty / Tariff %</label>
                <input
                  type="number"
                  step="0.5"
                  value={assumptions.dutyTariffPct}
                  onChange={(e) => setAssumptions({ ...assumptions, dutyTariffPct: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* PPC & Conversion */}
          <div className="space-y-3">
            <h4 className="text-xs font-black text-neutral-900 dark:text-white uppercase">4. PPC & Conversion Targets</h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Target CPC ($)</label>
                <input
                  type="number"
                  step="0.05"
                  value={assumptions.targetPpcCpc}
                  onChange={(e) => setAssumptions({ ...assumptions, targetPpcCpc: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Conversion Rate %</label>
                <input
                  type="number"
                  step="0.5"
                  value={assumptions.targetConversionRatePct}
                  onChange={(e) => setAssumptions({ ...assumptions, targetConversionRatePct: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Volume & Cash Flow */}
          <div className="space-y-3">
            <h4 className="text-xs font-black text-neutral-900 dark:text-white uppercase">5. Volume & Order Size</h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Monthly Volume (units)</label>
                <input
                  type="number"
                  step="50"
                  value={assumptions.monthlySalesVolume}
                  onChange={(e) => setAssumptions({ ...assumptions, monthlySalesVolume: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300">Initial Order Qty</label>
                <input
                  type="number"
                  step="50"
                  value={assumptions.initialOrderQty}
                  onChange={(e) => setAssumptions({ ...assumptions, initialOrderQty: Number(e.target.value) })}
                  className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100"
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
                  Effective Realized Price: <strong className="text-neutral-900 dark:text-white">{formatCurrency(activeScenario.effectivePrice, "N/A", assumptions.marketplace)}</strong> (after discounts)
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
                  {formatCurrency(activeScenario.contributionProfitPerUnit, "N/A", assumptions.marketplace)}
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
                  {formatCurrency(activeScenario.monthlyProfit, "N/A", assumptions.marketplace)}
                </span>
              </div>
            </div>

            {/* Cost Component Breakdown */}
            <div className="space-y-2">
              <h4 className="text-xs font-black text-neutral-900 dark:text-white uppercase">Unit Cost &amp; Fee Breakdown</h4>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between p-2 bg-neutral-50 dark:bg-slate-950 rounded-xl border border-neutral-200 dark:border-slate-800">
                  <span className="text-neutral-700 dark:text-slate-300">Factory COGS + Packaging + Prep</span>
                  <strong className="text-neutral-900 dark:text-white">{formatCurrency(activeScenario.cogsTotal, "N/A", assumptions.marketplace)}</strong>
                </div>
                <div className="flex justify-between p-2 bg-neutral-50 dark:bg-slate-950 rounded-xl border border-neutral-200 dark:border-slate-800">
                  <span className="text-neutral-700 dark:text-slate-300">Inbound Freight, Tariff &amp; Placement</span>
                  <strong className="text-neutral-900 dark:text-white">{formatCurrency(activeScenario.logisticsTotal, "N/A", assumptions.marketplace)}</strong>
                </div>
                <div className="flex justify-between p-2 bg-neutral-50 dark:bg-slate-950 rounded-xl border border-neutral-200 dark:border-slate-800">
                  <span className="text-neutral-700 dark:text-slate-300">Amazon Referral &amp; FBA Pick/Pack</span>
                  <strong className="text-neutral-900 dark:text-white">{formatCurrency(activeScenario.amazonFeesTotal, "N/A", assumptions.marketplace)}</strong>
                </div>
                {activeScenario.vatAmount > 0 && (
                  <div className="flex justify-between p-2 bg-amber-50/50 dark:bg-amber-950/20 rounded-xl border border-amber-200 dark:border-amber-900/40">
                    <span className="text-amber-900 dark:text-amber-300">VAT ({mktConfig.vatRatePct}% Baked Into Price)</span>
                    <strong className="text-amber-950 dark:text-amber-200">{formatCurrency(activeScenario.vatAmount, "N/A", assumptions.marketplace)}</strong>
                  </div>
                )}
                <div className="flex justify-between p-2 bg-neutral-50 dark:bg-slate-950 rounded-xl border border-neutral-200 dark:border-slate-800">
                  <span className="text-neutral-700 dark:text-slate-300">PPC Advertising Acquisition Cost</span>
                  <strong className="text-neutral-900 dark:text-white">{formatCurrency(activeScenario.ppcCostTotal, "N/A", assumptions.marketplace)}</strong>
                </div>
                <div className="flex justify-between p-2 bg-neutral-50 dark:bg-slate-950 rounded-xl border border-neutral-200 dark:border-slate-800">
                  <span className="text-neutral-700 dark:text-slate-300">Returns, Refunds &amp; Financing Cost</span>
                  <strong className="text-neutral-900 dark:text-white">{formatCurrency(activeScenario.returnsCostTotal + activeScenario.financingCostTotal, "N/A", assumptions.marketplace)}</strong>
                </div>
                <div className="flex justify-between p-2.5 bg-neutral-900 dark:bg-slate-950 text-white border border-neutral-900 dark:border-slate-800 rounded-xl font-black">
                  <span>Total Landed &amp; Operational Cost</span>
                  <span>{formatCurrency(activeScenario.totalCostPerUnit, "N/A", assumptions.marketplace)}</span>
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
