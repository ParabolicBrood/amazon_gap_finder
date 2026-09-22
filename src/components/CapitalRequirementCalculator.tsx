/**
 * src/components/CapitalRequirementCalculator.tsx
 * Required Launch Capital & Runaway Loss Risk Calculator
 */

import React, { useState } from 'react';
import { ShieldAlert, DollarSign, Calculator, Layers, AlertTriangle, CheckCircle2 } from 'lucide-react';

export interface CapitalRequirementCalculatorProps {
  cogsFOB?: number;
  retailPrice?: number;
  initialOrderQty?: number;
}

export const CapitalRequirementCalculator: React.FC<CapitalRequirementCalculatorProps> = ({
  cogsFOB = 8.00,
  retailPrice = 34.00,
  initialOrderQty = 600
}) => {
  const [cogs, setCogs] = useState<number>(cogsFOB);
  const [asp, setAsp] = useState<number>(retailPrice);
  const [ppcDailyBudget, setPpcDailyBudget] = useState<number>(15);

  // 1. Test Launch (300 units)
  const testInventory = 300 * cogs;
  const testFreight = 800;
  const testPrep = 100;
  const testPhotos = 200;
  const testPpc = 4 * 7 * ppcDailyBudget; // 4 weeks
  const testPromos = 50;
  const testSubtotal = testInventory + testFreight + testPrep + testPhotos + testPpc + testPromos + 50;
  const testContingency = Math.round(testSubtotal * 0.10);
  const testTotal = testSubtotal + testContingency;

  // 2. Recommended Launch (600 units)
  const recInventory = 600 * cogs;
  const recFreight = 1400;
  const recPrep = 200;
  const recPhotos = 400;
  const recPpc = 8 * 7 * ppcDailyBudget; // 8 weeks
  const recPromos = 150;
  const recVine = 300;
  const recAplus = 200;
  const recSubtotal = recInventory + recFreight + recPrep + recPhotos + recPpc + recPromos + recVine + recAplus + 100;
  const recContingency = Math.round(recSubtotal * 0.10);
  const recTotal = recSubtotal + recContingency;

  // 3. Comfortable Launch (1,000 units)
  const comInventory = 1000 * cogs;
  const comFreight = 2000;
  const comPrep = 300;
  const comPhotos = 500;
  const comPpc = 12 * 7 * (ppcDailyBudget * 1.33); // 12 weeks
  const comPromos = 250;
  const comVine = 500;
  const comAplus = 300;
  const comReorderReserve = 1000;
  const comSubtotal = comInventory + comFreight + comPrep + comPhotos + comPpc + comPromos + comVine + comAplus + comReorderReserve + 150;
  const comContingency = Math.round(comSubtotal * 0.10);
  const comTotal = comSubtotal + comContingency;

  // Runaway Calculation (Worst Case Loss)
  const worstCaseLoss = Math.round(testInventory * 0.8 + testFreight + testPpc);

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-slate-900 dark:text-slate-100 shadow-xl space-y-6">
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 rounded-lg border border-amber-500/20">
            <Calculator className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white">FBA Capital Requirement & Runaway Risk Engine</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">Protects seller capital with itemized launch budgets and worst-case runaway risk analysis.</p>
          </div>
        </div>
      </div>

      {/* Interactive Parameter Controls */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-neutral-50 dark:bg-slate-850 p-4 rounded-lg border border-slate-200 dark:border-slate-800">
        <div>
          <label htmlFor="cap-req-unit-cogs" className="text-xs font-semibold text-slate-700 dark:text-slate-400 block mb-1">
            Unit Landed COGS ($)
          </label>
          <input
            id="cap-req-unit-cogs"
            type="number"
            step="0.50"
            value={cogs}
            aria-label="Unit Landed COGS ($)"
            onChange={(e) => setCogs(Math.max(1, parseFloat(e.target.value) || 0))}
            className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none"
          />
        </div>
        <div>
          <label htmlFor="cap-req-target-price" className="text-xs font-semibold text-slate-700 dark:text-slate-400 block mb-1">
            Target Selling Price ($)
          </label>
          <input
            id="cap-req-target-price"
            type="number"
            step="1.00"
            value={asp}
            aria-label="Target Selling Price ($)"
            onChange={(e) => setAsp(Math.max(5, parseFloat(e.target.value) || 0))}
            className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none"
          />
        </div>
        <div>
          <label htmlFor="cap-req-ppc-budget" className="text-xs font-semibold text-slate-700 dark:text-slate-400 block mb-1">
            Launch PPC Daily Budget ($)
          </label>
          <input
            id="cap-req-ppc-budget"
            type="number"
            step="5"
            value={ppcDailyBudget}
            aria-label="Launch PPC Daily Budget ($)"
            onChange={(e) => setPpcDailyBudget(Math.max(5, parseFloat(e.target.value) || 0))}
            className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-sm text-slate-900 dark:text-white focus:outline-none focus:border-amber-500 focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:outline-none"
          />
        </div>
      </div>

      {/* Three Tiers Matrix */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Tier 1: Test Launch */}
        <div className="bg-neutral-50 dark:bg-slate-950/80 rounded-lg p-5 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-800 pb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400">Test Launch (300 Units)</span>
            <span className="text-lg font-extrabold text-slate-900 dark:text-white">${testTotal.toLocaleString()}</span>
          </div>
          <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
            <div className="flex justify-between"><span>Inventory (300 @ ${cogs})</span><span>${testInventory.toLocaleString()}</span></div>
            <div className="flex justify-between"><span>Freight (Ocean/FOB)</span><span>${testFreight}</span></div>
            <div className="flex justify-between"><span>Placement & Prep</span><span>${testPrep}</span></div>
            <div className="flex justify-between"><span>Photos & Listing</span><span>${testPhotos}</span></div>
            <div className="flex justify-between"><span>PPC (4 wks @ ${ppcDailyBudget}/day)</span><span>${testPpc}</span></div>
            <div className="flex justify-between text-slate-500 dark:text-slate-400"><span>10% Contingency</span><span>${testContingency}</span></div>
          </div>
        </div>

        {/* Tier 2: Recommended Launch */}
        <div className="bg-amber-50 dark:bg-amber-950/20 rounded-lg p-5 border border-amber-300 dark:border-amber-500/30 space-y-3 relative">
          <span className="absolute -top-2.5 right-4 bg-amber-500 text-slate-950 text-[10px] font-bold px-2 py-0.5 rounded">RECOMMENDED</span>
          <div className="flex justify-between items-center border-b border-amber-300 dark:border-amber-500/20 pb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300">Recommended (600 Units)</span>
            <span className="text-lg font-extrabold text-amber-800 dark:text-amber-400">${recTotal.toLocaleString()}</span>
          </div>
          <div className="space-y-1.5 text-xs text-slate-800 dark:text-slate-300">
            <div className="flex justify-between"><span>Inventory (600 @ ${cogs})</span><span>${recInventory.toLocaleString()}</span></div>
            <div className="flex justify-between"><span>Freight & Placement</span><span>${recFreight + recPrep}</span></div>
            <div className="flex justify-between"><span>Photos & Video</span><span>${recPhotos}</span></div>
            <div className="flex justify-between"><span>PPC (8 wks @ ${ppcDailyBudget}/day)</span><span>${recPpc}</span></div>
            <div className="flex justify-between"><span>Vine & A+ Content</span><span>${recVine + recAplus}</span></div>
            <div className="flex justify-between text-amber-700 dark:text-amber-500/70"><span>10% Contingency</span><span>${recContingency}</span></div>
          </div>
        </div>

        {/* Tier 3: Comfortable Launch */}
        <div className="bg-neutral-50 dark:bg-slate-950/80 rounded-lg p-5 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex justify-between items-center border-b border-slate-200 dark:border-slate-800 pb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">Comfortable (1,000 Units)</span>
            <span className="text-lg font-extrabold text-slate-900 dark:text-white">${comTotal.toLocaleString()}</span>
          </div>
          <div className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
            <div className="flex justify-between"><span>Inventory (1,000 @ ${cogs})</span><span>${comInventory.toLocaleString()}</span></div>
            <div className="flex justify-between"><span>Freight & Placement</span><span>${comFreight + comPrep}</span></div>
            <div className="flex justify-between"><span>Media & A+ Content</span><span>${comPhotos + comAplus}</span></div>
            <div className="flex justify-between"><span>PPC (12 wks)</span><span>${comPpc}</span></div>
            <div className="flex justify-between"><span>Reorder Reserve</span><span>${comReorderReserve}</span></div>
            <div className="flex justify-between text-slate-500 dark:text-slate-400"><span>10% Contingency</span><span>${comContingency}</span></div>
          </div>
        </div>
      </div>

      {/* Worst-Case Runaway Risk Warning */}
      <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-300 dark:border-rose-500/30 rounded-lg p-4 flex items-start gap-3">
        <ShieldAlert className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
        <div className="text-xs space-y-1">
          <div className="font-bold text-rose-950 dark:text-rose-300 uppercase tracking-wide">Runaway Risk Calculation (Worst Case Failure)</div>
          <p className="text-slate-700 dark:text-slate-300">
            If a test launch fails completely with zero organic traction, total non-recoverable capital loss is bounded to approximately{' '}
            <strong className="text-rose-600 dark:text-rose-400">${worstCaseLoss.toLocaleString()}</strong> (unsold inventory write-down + wasted PPC).
          </p>
        </div>
      </div>
    </div>
  );
};
