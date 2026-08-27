/**
 * src/components/LaunchSimulationEngine.tsx
 * Interactive 90-Day New Seller FBA Launch Simulation Engine
 */

import React, { useState } from 'react';
import { Rocket, TrendingUp, DollarSign, Target, AlertTriangle, ShieldCheck, RefreshCw } from 'lucide-react';

export interface LaunchSimulationEngineProps {
  sellingPrice?: number;
  cogsFOB?: number;
}

export const LaunchSimulationEngine: React.FC<LaunchSimulationEngineProps> = ({
  sellingPrice = 34.00,
  cogsFOB = 8.00
}) => {
  const [asp, setAsp] = useState<number>(sellingPrice);
  const [cogs, setCogs] = useState<number>(cogsFOB);
  const [ppcDailyBudget, setPpcDailyBudget] = useState<number>(15);
  const [targetCpc, setTargetCpc] = useState<number>(1.50);
  const [conversionRatePct, setConversionRatePct] = useState<number>(8.0);
  const [reviewConversionPct, setReviewConversionPct] = useState<number>(20.0);

  // Week 1-2 (Launch Phase - 14 days)
  const w1_clicksPerDay = ppcDailyBudget / targetCpc;
  const w1_ppcOrdersPerDay = (w1_clicksPerDay * conversionRatePct) / 100;
  const w1_organicOrdersPerDay = 1.0;
  const w1_totalOrdersPerDay = w1_ppcOrdersPerDay + w1_organicOrdersPerDay;
  const w1_cumulativeOrders = Math.round(w1_totalOrdersPerDay * 14);
  const w1_ppcSpend = ppcDailyBudget * 14;
  const w1_reviews = Math.round(w1_cumulativeOrders * (reviewConversionPct / 100));

  // Week 3-4 (Early Ramp - 14 days)
  const w2_clicksPerDay = (ppcDailyBudget * 1.1) / targetCpc;
  const w2_ppcOrdersPerDay = (w2_clicksPerDay * (conversionRatePct + 0.5)) / 100;
  const w2_organicOrdersPerDay = 3.0;
  const w2_totalOrdersPerDay = w2_ppcOrdersPerDay + w2_organicOrdersPerDay;
  const w2_cumulativeOrders = w1_cumulativeOrders + Math.round(w2_totalOrdersPerDay * 14);
  const w2_ppcSpend = w1_ppcSpend + (ppcDailyBudget * 1.1 * 14);
  const w2_reviews = Math.round(w2_cumulativeOrders * (reviewConversionPct / 100));

  // Week 5-8 (Growth Phase - 28 days)
  const w3_clicksPerDay = (ppcDailyBudget * 1.25) / targetCpc;
  const w3_ppcOrdersPerDay = (w3_clicksPerDay * (conversionRatePct + 1.0)) / 100;
  const w3_organicOrdersPerDay = 6.0;
  const w3_totalOrdersPerDay = w3_ppcOrdersPerDay + w3_organicOrdersPerDay;
  const w3_cumulativeOrders = w2_cumulativeOrders + Math.round(w3_totalOrdersPerDay * 28);
  const w3_ppcSpend = w2_ppcSpend + (ppcDailyBudget * 1.25 * 28);
  const w3_reviews = Math.round(w3_cumulativeOrders * (reviewConversionPct / 100));

  // Week 9-12 (Stabilization Phase - 28 days)
  const w4_clicksPerDay = (ppcDailyBudget * 1.33) / targetCpc;
  const w4_ppcOrdersPerDay = (w4_clicksPerDay * (conversionRatePct + 2.0)) / 100;
  const w4_organicOrdersPerDay = 10.0;
  const w4_totalOrdersPerDay = w4_ppcOrdersPerDay + w4_organicOrdersPerDay;
  const w4_cumulativeOrders = w3_cumulativeOrders + Math.round(w4_totalOrdersPerDay * 28);
  const totalPpcSpend = Math.round(w3_ppcSpend + (ppcDailyBudget * 1.33 * 28));
  const totalReviews = Math.round(w4_cumulativeOrders * (reviewConversionPct / 100));

  // 90-Day Financial Totals
  const totalRevenue = Math.round(w4_cumulativeOrders * asp);
  const totalCogs = Math.round(w4_cumulativeOrders * cogs);
  const totalAmazonFees = Math.round(w4_cumulativeOrders * (asp * 0.15 + 4.50));
  const totalReturnLoss = Math.round(w4_cumulativeOrders * 0.40);
  const totalNetProfit = totalRevenue - totalCogs - totalAmazonFees - totalPpcSpend - totalReturnLoss;
  const tacosPct = totalRevenue > 0 ? ((totalPpcSpend / totalRevenue) * 100).toFixed(1) : '0';

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-slate-900 dark:text-slate-100 shadow-xl space-y-6">
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 rounded-lg border border-indigo-500/20">
            <Rocket className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">90-Day New Seller Launch Simulation Engine</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">Simulates weekly sales ramp, review acquisition, PPC spend, and net profit trajectory.</p>
          </div>
        </div>
      </div>

      {/* Control Sliders */}
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 bg-neutral-50 dark:bg-slate-850 p-4 rounded-lg border border-slate-200 dark:border-slate-800">
        <div>
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-400 flex justify-between mb-1">
            <span>PPC Daily Budget ($)</span>
            <span className="text-indigo-600 dark:text-indigo-400 font-bold">${ppcDailyBudget}/day</span>
          </label>
          <input
            type="range" min="5" max="100" step="5"
            value={ppcDailyBudget} onChange={e => setPpcDailyBudget(parseInt(e.target.value, 10))}
            className="w-full accent-indigo-500 bg-slate-200 dark:bg-slate-800 h-1.5 rounded cursor-pointer"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-400 flex justify-between mb-1">
            <span>Target CPC ($)</span>
            <span className="text-amber-600 dark:text-amber-400 font-bold">${targetCpc.toFixed(2)}</span>
          </label>
          <input
            type="range" min="0.50" max="3.50" step="0.10"
            value={targetCpc} onChange={e => setTargetCpc(parseFloat(e.target.value))}
            className="w-full accent-amber-500 bg-slate-200 dark:bg-slate-800 h-1.5 rounded cursor-pointer"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-400 flex justify-between mb-1">
            <span>Base CVR (%)</span>
            <span className="text-purple-600 dark:text-purple-400 font-bold">{conversionRatePct.toFixed(1)}%</span>
          </label>
          <input
            type="range" min="3" max="20" step="0.5"
            value={conversionRatePct} onChange={e => setConversionRatePct(parseFloat(e.target.value))}
            className="w-full accent-purple-500 bg-slate-200 dark:bg-slate-800 h-1.5 rounded cursor-pointer"
          />
        </div>
      </div>

      {/* 4 Phases Matrix */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Phase 1 */}
        <div className="bg-neutral-50 dark:bg-slate-950 p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">Week 1–2 (Launch Phase)</div>
          <div className="text-lg font-extrabold text-slate-900 dark:text-white">{w1_totalOrdersPerDay.toFixed(1)} units/day</div>
          <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
            <div className="flex justify-between"><span>Cumulative Sold:</span><span className="text-slate-900 dark:text-white font-bold">{w1_cumulativeOrders}</span></div>
            <div className="flex justify-between"><span>PPC Spent:</span><span className="text-amber-600 dark:text-amber-400 font-bold">${w1_ppcSpend}</span></div>
            <div className="flex justify-between"><span>Reviews:</span><span className="text-emerald-600 dark:text-emerald-400 font-bold">~{w1_reviews}</span></div>
          </div>
        </div>

        {/* Phase 2 */}
        <div className="bg-neutral-50 dark:bg-slate-950 p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400">Week 3–4 (Early Ramp)</div>
          <div className="text-lg font-extrabold text-slate-900 dark:text-white">{w2_totalOrdersPerDay.toFixed(1)} units/day</div>
          <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
            <div className="flex justify-between"><span>Cumulative Sold:</span><span className="text-slate-900 dark:text-white font-bold">{w2_cumulativeOrders}</span></div>
            <div className="flex justify-between"><span>PPC Spent:</span><span className="text-amber-600 dark:text-amber-400 font-bold">${Math.round(w2_ppcSpend)}</span></div>
            <div className="flex justify-between"><span>Reviews:</span><span className="text-emerald-600 dark:text-emerald-400 font-bold">~{w2_reviews}</span></div>
          </div>
        </div>

        {/* Phase 3 */}
        <div className="bg-neutral-50 dark:bg-slate-950 p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">Week 5–8 (Growth Phase)</div>
          <div className="text-lg font-extrabold text-slate-900 dark:text-white">{w3_totalOrdersPerDay.toFixed(1)} units/day</div>
          <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
            <div className="flex justify-between"><span>Cumulative Sold:</span><span className="text-slate-900 dark:text-white font-bold">{w3_cumulativeOrders}</span></div>
            <div className="flex justify-between"><span>PPC Spent:</span><span className="text-amber-600 dark:text-amber-400 font-bold">${Math.round(w3_ppcSpend)}</span></div>
            <div className="flex justify-between"><span>Reviews:</span><span className="text-emerald-600 dark:text-emerald-400 font-bold">~{w3_reviews}</span></div>
          </div>
        </div>

        {/* Phase 4 */}
        <div className="bg-neutral-50 dark:bg-slate-950 p-4 rounded-lg border border-slate-200 dark:border-slate-800 space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Week 9–12 (Stabilization)</div>
          <div className="text-lg font-extrabold text-slate-900 dark:text-white">{w4_totalOrdersPerDay.toFixed(1)} units/day</div>
          <div className="text-xs text-slate-600 dark:text-slate-400 space-y-1">
            <div className="flex justify-between"><span>Cumulative Sold:</span><span className="text-slate-900 dark:text-white font-bold">{w4_cumulativeOrders}</span></div>
            <div className="flex justify-between"><span>PPC Spent:</span><span className="text-amber-600 dark:text-amber-400 font-bold">${totalPpcSpend.toLocaleString()}</span></div>
            <div className="flex justify-between"><span>Reviews:</span><span className="text-emerald-600 dark:text-emerald-400 font-bold">~{totalReviews}</span></div>
          </div>
        </div>
      </div>

      {/* Financial Output Summary */}
      <div className="bg-neutral-50 dark:bg-slate-950 rounded-lg p-5 border border-slate-200 dark:border-slate-800 grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
        <div>
          <div className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">Cumulative Revenue</div>
          <div className="text-lg font-extrabold text-slate-900 dark:text-white">${totalRevenue.toLocaleString()}</div>
        </div>
        <div>
          <div className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">Cumulative PPC Spend</div>
          <div className="text-lg font-extrabold text-amber-600 dark:text-amber-400">${totalPpcSpend.toLocaleString()}</div>
        </div>
        <div>
          <div className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">Cumulative Net Profit</div>
          <div className={`text-lg font-extrabold ${totalNetProfit > 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'}`}>
            ${totalNetProfit.toLocaleString()}
          </div>
        </div>
        <div>
          <div className="text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">TACOS (Ad Spend / Revenue)</div>
          <div className="text-lg font-extrabold text-indigo-600 dark:text-indigo-400">{tacosPct}%</div>
        </div>
      </div>
    </div>
  );
};
