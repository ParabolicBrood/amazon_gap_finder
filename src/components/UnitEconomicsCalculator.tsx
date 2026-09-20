/**
 * src/components/UnitEconomicsCalculator.tsx
 * Production Unit Economics Calculator with Sensitivity Analysis & Sensitivity Drivers
 */

import React, { useState } from 'react';
import { Calculator, DollarSign, TrendingUp, TrendingDown, ShieldAlert, Sliders, CheckCircle2 } from 'lucide-react';
import { evaluateScenario, UnitEconomicsAssumptions } from '../services/unitEconomicsEngine';

export interface UnitEconomicsCalculatorProps {
  initialPrice?: number;
  initialCogs?: number;
  initialCategory?: string;
}

export const UnitEconomicsCalculator: React.FC<UnitEconomicsCalculatorProps> = ({
  initialPrice = 34.00,
  initialCogs = 8.00,
  initialCategory = 'Health & Household'
}) => {
  const [price, setPrice] = useState<number>(initialPrice);
  const [cogs, setCogs] = useState<number>(initialCogs);
  const [orderQty, setOrderQty] = useState<number>(600);
  const [ppcDailyBudget, setPpcDailyBudget] = useState<number>(15);
  const [targetCpc, setTargetCpc] = useState<number>(1.50);
  const [conversionRatePct, setConversionRatePct] = useState<number>(10.0);

  const assumptions: UnitEconomicsAssumptions = {
    productTitle: 'Berberine Powder 100g Kit',
    category: initialCategory,
    marketplace: 'US',
    currency: '$',
    retailPrice: price,
    discountOrCouponPct: 0,
    cogsFOB: cogs,
    inspectionRatePerUnit: 0.20,
    defectScrapAllowancePct: 2,
    packagingCost: 0.50,
    prepFee: 0.30,
    weightLbs: 0.8,
    dimensions: { length: 8, width: 6, height: 2 },
    inboundShippingRatePerLb: 1.50,
    dutyTariffPct: 5.0,
    inboundPlacementFee: 0.30,
    monthlyStorageFeePerUnit: 0.25,
    removalDisposalBufferPerUnit: 0.10,
    returnProcessingCost: 0.50,
    targetPpcCpc: targetCpc,
    targetConversionRatePct: conversionRatePct,
    targetTacosPct: 15,
    inventoryFinancingInterestPct: 8,
    initialOrderQty: orderQty,
    monthlySalesVolume: orderQty
  };

  const baseResult = evaluateScenario(assumptions, 'base');

  // Sensitivity Shifts
  const cpcPlus20Result = evaluateScenario({ ...assumptions, targetPpcCpc: targetCpc * 1.20 }, 'base');
  const cogs12Result = evaluateScenario({ ...assumptions, cogsFOB: Math.max(cogs, 12.00) }, 'base');
  const priceDrop28Result = evaluateScenario({ ...assumptions, retailPrice: 28.00 }, 'base');

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-slate-900 dark:text-slate-100 shadow-xl space-y-6">
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 rounded-lg border border-emerald-500/20">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">FBA Profitability & Sensitivity Engine</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">Real-time unit economics breakdown with dynamic sensitivity analysis.</p>
          </div>
        </div>
        <div className="text-right">
          <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">Net Margin</div>
          <div className={`text-xl font-black ${baseResult.marginPct >= 20 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
            {baseResult.marginPct.toFixed(1)}%
          </div>
        </div>
      </div>

      {/* Interactive Sliders / Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 bg-neutral-50 dark:bg-slate-850 p-4 rounded-lg border border-slate-200 dark:border-slate-800">
        <div>
          <label htmlFor="unit-econ-selling-price" className="text-xs font-semibold text-slate-700 dark:text-slate-400 flex justify-between mb-1">
            <span>Selling Price (ASP)</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-bold">${price.toFixed(2)}</span>
          </label>
          <input
            id="unit-econ-selling-price"
            type="range" min="20" max="80" step="1"
            value={price} onChange={e => setPrice(parseFloat(e.target.value))}
            aria-label="Selling Price (ASP)"
            aria-valuenow={price}
            aria-valuemin={20}
            aria-valuemax={80}
            aria-valuetext={`$${price.toFixed(2)}`}
            className="w-full accent-emerald-500 bg-slate-200 dark:bg-slate-800 h-1.5 rounded cursor-pointer focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none"
          />
        </div>

        <div>
          <label htmlFor="unit-econ-landed-cogs" className="text-xs font-semibold text-slate-700 dark:text-slate-400 flex justify-between mb-1">
            <span>Landed COGS ($)</span>
            <span className="text-amber-600 dark:text-amber-400 font-bold">${cogs.toFixed(2)}</span>
          </label>
          <input
            id="unit-econ-landed-cogs"
            type="range" min="3" max="25" step="0.5"
            value={cogs} onChange={e => setCogs(parseFloat(e.target.value))}
            aria-label="Landed COGS"
            aria-valuenow={cogs}
            aria-valuemin={3}
            aria-valuemax={25}
            aria-valuetext={`$${cogs.toFixed(2)}`}
            className="w-full accent-amber-500 bg-slate-200 dark:bg-slate-800 h-1.5 rounded cursor-pointer focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none"
          />
        </div>

        <div>
          <label htmlFor="unit-econ-order-qty" className="text-xs font-semibold text-slate-700 dark:text-slate-400 flex justify-between mb-1">
            <span>Order Quantity</span>
            <span className="text-sky-600 dark:text-sky-400 font-bold">{orderQty.toLocaleString()} units</span>
          </label>
          <input
            id="unit-econ-order-qty"
            type="range" min="100" max="3000" step="100"
            value={orderQty} onChange={e => setOrderQty(parseInt(e.target.value, 10))}
            aria-label="Order Quantity"
            aria-valuenow={orderQty}
            aria-valuemin={100}
            aria-valuemax={3000}
            aria-valuetext={`${orderQty.toLocaleString()} units`}
            className="w-full accent-sky-500 bg-slate-200 dark:bg-slate-800 h-1.5 rounded cursor-pointer focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:outline-none"
          />
        </div>

        <div>
          <label htmlFor="unit-econ-target-cpc" className="text-xs font-semibold text-slate-700 dark:text-slate-400 flex justify-between mb-1">
            <span>Target PPC CPC ($)</span>
            <span className="text-indigo-600 dark:text-indigo-400 font-bold">${targetCpc.toFixed(2)}</span>
          </label>
          <input
            id="unit-econ-target-cpc"
            type="range" min="0.50" max="4.00" step="0.10"
            value={targetCpc} onChange={e => setTargetCpc(parseFloat(e.target.value))}
            aria-label="Target PPC CPC"
            aria-valuenow={targetCpc}
            aria-valuemin={0.5}
            aria-valuemax={4}
            aria-valuetext={`$${targetCpc.toFixed(2)}`}
            className="w-full accent-indigo-500 bg-slate-200 dark:bg-slate-800 h-1.5 rounded cursor-pointer focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none"
          />
        </div>

        <div>
          <label htmlFor="unit-econ-expected-cvr" className="text-xs font-semibold text-slate-700 dark:text-slate-400 flex justify-between mb-1">
            <span>Expected CVR (%)</span>
            <span className="text-purple-600 dark:text-purple-400 font-bold">{conversionRatePct.toFixed(1)}%</span>
          </label>
          <input
            id="unit-econ-expected-cvr"
            type="range" min="3" max="25" step="0.5"
            value={conversionRatePct} onChange={e => setConversionRatePct(parseFloat(e.target.value))}
            aria-label="Expected Conversion Rate"
            aria-valuenow={conversionRatePct}
            aria-valuemin={3}
            aria-valuemax={25}
            aria-valuetext={`${conversionRatePct.toFixed(1)}%`}
            className="w-full accent-purple-500 bg-slate-200 dark:bg-slate-800 h-1.5 rounded cursor-pointer focus-visible:ring-2 focus-visible:ring-purple-500 focus-visible:outline-none"
          />
        </div>

        <div>
          <label htmlFor="unit-econ-ppc-budget" className="text-xs font-semibold text-slate-700 dark:text-slate-400 flex justify-between mb-1">
            <span>PPC Daily Budget</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-bold">${ppcDailyBudget}/day</span>
          </label>
          <input
            id="unit-econ-ppc-budget"
            type="range" min="5" max="100" step="5"
            value={ppcDailyBudget} onChange={e => setPpcDailyBudget(parseInt(e.target.value, 10))}
            aria-label="PPC Daily Budget"
            aria-valuenow={ppcDailyBudget}
            aria-valuemin={5}
            aria-valuemax={100}
            aria-valuetext={`$${ppcDailyBudget} per day`}
            className="w-full accent-emerald-500 bg-slate-200 dark:bg-slate-800 h-1.5 rounded cursor-pointer focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:outline-none"
          />
        </div>
      </div>

      {/* Financial Output Table */}
      <div className="bg-neutral-50 dark:bg-slate-950 rounded-lg p-4 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
        <div className="flex justify-between border-b border-slate-200 dark:border-slate-800 pb-1.5 font-bold text-slate-800 dark:text-slate-300">
          <span>Gross Selling Price (ASP)</span>
          <span className="text-slate-900 dark:text-white">${baseResult.effectivePrice.toFixed(2)}</span>
        </div>
        <div className="flex justify-between text-slate-600 dark:text-slate-400 pl-3">
          <span>Less: Total COGS (FOB + Packaging + Prep)</span>
          <span className="text-rose-600 dark:text-rose-400">-${baseResult.cogsTotal.toFixed(2)}</span>
        </div>
        <div className="flex justify-between text-slate-600 dark:text-slate-400 pl-3">
          <span>Less: Referral Fee (Amazon Category Rate)</span>
          <span className="text-rose-600 dark:text-rose-400">-${baseResult.referralFeeAmount.toFixed(2)}</span>
        </div>
        <div className="flex justify-between text-slate-600 dark:text-slate-400 pl-3">
          <span>Less: FBA Fulfillment (Pick & Pack)</span>
          <span className="text-rose-600 dark:text-rose-400">-${baseResult.fbaFulfillmentFeeAmount.toFixed(2)}</span>
        </div>
        <div className="flex justify-between text-slate-600 dark:text-slate-400 pl-3">
          <span>Less: Inbound Placement & Freight</span>
          <span className="text-rose-600 dark:text-rose-400">-${baseResult.logisticsTotal.toFixed(2)}</span>
        </div>
        <div className="flex justify-between text-slate-600 dark:text-slate-400 pl-3">
          <span>Less: Return & Defect Allowance</span>
          <span className="text-rose-600 dark:text-rose-400">-${baseResult.returnsCostTotal.toFixed(2)}</span>
        </div>
        <div className="flex justify-between border-t border-slate-200 dark:border-slate-800 pt-1.5 font-bold text-slate-800 dark:text-slate-200">
          <span>Contribution Profit</span>
          <span className="text-emerald-600 dark:text-emerald-400">${baseResult.contributionProfitPerUnit.toFixed(2)} ({((baseResult.contributionProfitPerUnit / baseResult.effectivePrice) * 100).toFixed(1)}%)</span>
        </div>
        <div className="flex justify-between text-slate-600 dark:text-slate-400 pl-3">
          <span>Less: Advertising / PPC (at {conversionRatePct}% CVR)</span>
          <span className="text-rose-600 dark:text-rose-400">-${baseResult.ppcCostTotal.toFixed(2)}</span>
        </div>
        <div className="flex justify-between border-t border-slate-200 dark:border-slate-800 pt-2 text-sm font-extrabold text-slate-900 dark:text-white">
          <span>Net Profit Per Unit</span>
          <span className={baseResult.contributionProfitPerUnit > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}>
            ${baseResult.contributionProfitPerUnit.toFixed(2)} ({baseResult.marginPct.toFixed(1)}%)
          </span>
        </div>
      </div>

      {/* Key Metric Highlights */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-center">
        <div className="bg-neutral-50 dark:bg-slate-950/60 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
          <div className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">ROI on COGS</div>
          <div className="text-base font-black text-sky-600 dark:text-sky-400">{baseResult.roiPct.toFixed(0)}%</div>
        </div>
        <div className="bg-neutral-50 dark:bg-slate-950/60 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
          <div className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">Break-Even CPC</div>
          <div className="text-base font-black text-amber-600 dark:text-amber-400">${baseResult.breakEvenCpc.toFixed(2)}</div>
        </div>
        <div className="bg-neutral-50 dark:bg-slate-950/60 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
          <div className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">Break-Even Price</div>
          <div className="text-base font-black text-purple-600 dark:text-purple-400">${baseResult.breakEvenSellingPrice.toFixed(2)}</div>
        </div>
        <div className="bg-neutral-50 dark:bg-slate-950/60 p-3 rounded-lg border border-slate-200 dark:border-slate-800">
          <div className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">Cash Required</div>
          <div className="text-base font-black text-emerald-600 dark:text-emerald-400">${baseResult.cashRequiredForInitialOrder.toLocaleString()}</div>
        </div>
      </div>

      {/* Sensitivity Analysis Matrix */}
      <div className="bg-neutral-50 dark:bg-slate-950/80 rounded-lg p-4 border border-slate-200 dark:border-slate-800 space-y-3">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-400 flex items-center gap-1.5">
          <Sliders className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          Sensitivity Stress Test Analysis
        </h4>
        <div className="space-y-2 text-xs">
          <div className="flex justify-between items-center p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <span className="text-slate-800 dark:text-slate-200">If CPC inflates +20% (to ${(targetCpc * 1.20).toFixed(2)})</span>
            <span className="font-bold text-amber-600 dark:text-amber-400">Net Profit: ${cpcPlus20Result.contributionProfitPerUnit.toFixed(2)} ({cpcPlus20Result.marginPct.toFixed(1)}%)</span>
          </div>
          <div className="flex justify-between items-center p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <span className="text-slate-800 dark:text-slate-200">If COGS rises to $12.00</span>
            <span className="font-bold text-rose-600 dark:text-rose-400">Net Profit: ${cogs12Result.contributionProfitPerUnit.toFixed(2)} ({cogs12Result.marginPct.toFixed(1)}%)</span>
          </div>
          <div className="flex justify-between items-center p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            <span className="text-slate-800 dark:text-slate-200">If Selling Price drops to $28.00</span>
            <span className="font-bold text-rose-600 dark:text-rose-400">Net Profit: ${priceDrop28Result.contributionProfitPerUnit.toFixed(2)} ({priceDrop28Result.marginPct.toFixed(1)}%)</span>
          </div>
        </div>
      </div>
    </div>
  );
};
