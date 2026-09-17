import React, { useState } from "react";
import { DollarSign, Sliders, TrendingUp, AlertCircle, RefreshCw } from "lucide-react";
import { SlideOverDrawer } from "../common/SlideOverDrawer";

interface EconomicsDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  initialSellingPrice?: number;
  initialCogsFob?: number;
  initialShippingDdp?: number;
}

export const EconomicsDrawer: React.FC<EconomicsDrawerProps> = ({
  isOpen,
  onClose,
  title = "Bamboo Matcha Whisk (Relevancy Gap)",
  initialSellingPrice = 34.99,
  initialCogsFob = 6.30,
  initialShippingDdp = 2.80,
}) => {
  const normSellingPrice = initialSellingPrice > 200 ? initialSellingPrice / 100 : initialSellingPrice;
  const normCogsFob = initialCogsFob > 200 ? initialCogsFob / 100 : initialCogsFob;
  const normShippingDdp = initialShippingDdp > 200 ? initialShippingDdp / 100 : initialShippingDdp;

  const [sellingPrice, setSellingPrice] = useState<number>(normSellingPrice);
  const [cogsFob, setCogsFob] = useState<number>(normCogsFob);
  const [shippingDdp, setShippingDdp] = useState<number>(normShippingDdp);
  const [ppcAdSpend, setPpcAdSpend] = useState<number>(3.15);
  const [scenario, setScenario] = useState<"conservative" | "base" | "optimistic">("base");

  // Dynamic fee calculations based on price & scenario
  const referralFee = Math.round(sellingPrice * 0.15 * 100) / 100;
  const fulfillmentFee = 5.25;

  // Scenario adjustments
  const scenarioMultiplier = scenario === "conservative" ? 1.25 : scenario === "optimistic" ? 0.85 : 1.0;
  const effectivePpc = Math.round(ppcAdSpend * scenarioMultiplier * 100) / 100;
  const totalCost = Math.round((cogsFob + shippingDdp + referralFee + fulfillmentFee + effectivePpc) * 100) / 100;
  const netProfit = Math.round((sellingPrice - totalCost) * 100) / 100;
  const netMargin = Math.round((netProfit / sellingPrice) * 100);
  const roi = Math.round((netProfit / (cogsFob + shippingDdp)) * 100);
  const breakEvenCpc = Math.round((netProfit / 3) * 100) / 100; // assuming 33% conversion rate

  const marginColor =
    netMargin >= 25
      ? "text-emerald-400 bg-emerald-500/10 border-emerald-500/30"
      : netMargin >= 20
      ? "text-amber-400 bg-amber-500/10 border-amber-500/30"
      : "text-rose-400 bg-rose-500/10 border-rose-500/30";

  return (
    <SlideOverDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Net Profit & Unit Economics Waterfall"
      subtitle={`Product Dossier: ${title}`}
      icon={<DollarSign className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />}
      badge={
        <span className={`px-2.5 py-0.5 rounded-full border text-xs font-black uppercase ${marginColor}`}>
          {netMargin}% Net Margin
        </span>
      }
    >
      {/* Scenario Pill Switcher */}
      <div className="bg-neutral-50 dark:bg-slate-950 p-4 rounded-2xl border border-neutral-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-neutral-600 dark:text-slate-400 uppercase tracking-wider">
            Unit Econ Modeling Scenario
          </span>
          <button
            type="button"
            aria-label="Reset unit economics inputs"
            onClick={() => {
              setSellingPrice(initialSellingPrice);
              setCogsFob(initialCogsFob);
              setShippingDdp(initialShippingDdp);
              setPpcAdSpend(3.15);
              setScenario("base");
            }}
            className="text-[11px] text-neutral-500 hover:text-neutral-900 dark:text-slate-400 dark:hover:text-white flex items-center gap-1 font-semibold focus-visible:ring-2 focus-visible:ring-indigo-500 focus:outline-none rounded-md px-1"
          >
            <RefreshCw className="w-3 h-3" /> Reset Inputs
          </button>
        </div>

        <div role="tablist" aria-label="Unit Econ Modeling Scenarios" className="grid grid-cols-3 gap-2 bg-neutral-100 dark:bg-slate-900 p-1.5 rounded-xl border border-neutral-200 dark:border-slate-800">
          <button
            type="button"
            role="tab"
            aria-selected={scenario === "conservative"}
            onClick={() => setScenario("conservative")}
            className={`py-2 px-3 rounded-lg text-xs font-bold transition-all focus-visible:ring-2 focus-visible:ring-indigo-500 focus:outline-none ${
              scenario === "conservative"
                ? "bg-rose-500 text-white shadow-md"
                : "text-neutral-600 dark:text-slate-400 hover:text-neutral-900 dark:hover:text-white"
            }`}
          >
            Conservative (+25% PPC)
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={scenario === "base"}
            onClick={() => setScenario("base")}
            className={`py-2 px-3 rounded-lg text-xs font-bold transition-all focus-visible:ring-2 focus-visible:ring-indigo-500 focus:outline-none ${
              scenario === "base"
                ? "bg-indigo-600 text-white shadow-md"
                : "text-neutral-600 dark:text-slate-400 hover:text-neutral-900 dark:hover:text-white"
            }`}
          >
            Base Target
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={scenario === "optimistic"}
            onClick={() => setScenario("optimistic")}
            className={`py-2 px-3 rounded-lg text-xs font-bold transition-all focus-visible:ring-2 focus-visible:ring-indigo-500 focus:outline-none ${
              scenario === "optimistic"
                ? "bg-emerald-500 text-slate-950 shadow-md"
                : "text-neutral-600 dark:text-slate-400 hover:text-neutral-900 dark:hover:text-white"
            }`}
          >
            Optimistic (-15% PPC)
          </button>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-slate-950/70 border border-neutral-200 dark:border-slate-800 text-center">
          <span className="text-[10px] font-bold text-neutral-500 dark:text-slate-400 uppercase">Est Net Profit</span>
          <div className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-1">${netProfit.toFixed(2)}</div>
        </div>
        <div className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-slate-950/70 border border-neutral-200 dark:border-slate-800 text-center">
          <span className="text-[10px] font-bold text-neutral-500 dark:text-slate-400 uppercase">Net Margin</span>
          <div className="text-xl font-black text-neutral-900 dark:text-white mt-1">{netMargin}%</div>
        </div>
        <div className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-slate-950/70 border border-neutral-200 dark:border-slate-800 text-center">
          <span className="text-[10px] font-bold text-neutral-500 dark:text-slate-400 uppercase">ROI %</span>
          <div className="text-xl font-black text-indigo-600 dark:text-indigo-400 mt-1">{roi}%</div>
        </div>
        <div className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-slate-950/70 border border-neutral-200 dark:border-slate-800 text-center">
          <span className="text-[10px] font-bold text-neutral-500 dark:text-slate-400 uppercase">Break-even CPC</span>
          <div className="text-xl font-black text-amber-600 dark:text-amber-400 mt-1">${breakEvenCpc.toFixed(2)}</div>
        </div>
      </div>

      {/* Interactive Sliders */}
      <div className="p-5 rounded-2xl bg-neutral-50 dark:bg-slate-950/50 border border-neutral-200 dark:border-slate-800 space-y-4">
        <h4 className="text-xs font-bold text-neutral-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
          <Sliders className="w-4 h-4 text-indigo-600 dark:text-indigo-400" /> Real-time Price & Cost Sliders
        </h4>

        {/* Selling Price Slider */}
        <div className="space-y-1">
          <div className="flex justify-between text-xs font-bold text-neutral-700 dark:text-slate-300">
            <span>Retail Selling Price (ASP):</span>
            <span className="text-indigo-600 dark:text-indigo-400 font-mono">${sellingPrice.toFixed(2)}</span>
          </div>
          <input
            type="range"
            aria-label="Retail Selling Price"
            aria-valuenow={sellingPrice}
            aria-valuetext={`$${sellingPrice.toFixed(2)}`}
            min={15}
            max={80}
            step={0.5}
            value={sellingPrice}
            onChange={(e) => setSellingPrice(parseFloat(e.target.value))}
            className="w-full h-2 bg-neutral-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-indigo-500 focus-visible:ring-2 focus-visible:ring-indigo-500 focus:outline-none"
          />
        </div>

        {/* COGS Slider */}
        <div className="space-y-1">
          <div className="flex justify-between text-xs font-bold text-neutral-700 dark:text-slate-300">
            <span>Supplier FOB Unit Cost:</span>
            <span className="text-amber-600 dark:text-amber-400 font-mono">${cogsFob.toFixed(2)}</span>
          </div>
          <input
            type="range"
            aria-label="Supplier FOB Unit Cost"
            aria-valuenow={cogsFob}
            aria-valuetext={`$${cogsFob.toFixed(2)}`}
            min={1}
            max={25}
            step={0.25}
            value={cogsFob}
            onChange={(e) => setCogsFob(parseFloat(e.target.value))}
            className="w-full h-2 bg-neutral-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500 focus-visible:ring-2 focus-visible:ring-indigo-500 focus:outline-none"
          />
        </div>

        {/* PPC Buffer Slider */}
        <div className="space-y-1">
          <div className="flex justify-between text-xs font-bold text-neutral-700 dark:text-slate-300">
            <span>TACoS Ad Buffer per Unit:</span>
            <span className="text-rose-600 dark:text-rose-400 font-mono">${ppcAdSpend.toFixed(2)}</span>
          </div>
          <input
            type="range"
            aria-label="TACoS Ad Buffer per Unit"
            aria-valuenow={ppcAdSpend}
            aria-valuetext={`$${ppcAdSpend.toFixed(2)}`}
            min={0}
            max={15}
            step={0.25}
            value={ppcAdSpend}
            onChange={(e) => setPpcAdSpend(parseFloat(e.target.value))}
            className="w-full h-2 bg-neutral-200 dark:bg-slate-800 rounded-lg appearance-none cursor-pointer accent-rose-500 focus-visible:ring-2 focus-visible:ring-indigo-500 focus:outline-none"
          />
        </div>
      </div>

      {/* Itemized Waterfall Breakdown */}
      <div className="p-5 rounded-2xl bg-neutral-50 dark:bg-slate-950/80 border border-neutral-200 dark:border-slate-800 space-y-3">
        <h4 className="text-xs font-bold text-neutral-700 dark:text-slate-300 uppercase tracking-wider">
          Itemized Fee & Expense Waterfall
        </h4>

        <div className="space-y-2 text-xs font-mono">
          <div className="flex justify-between text-neutral-800 dark:text-slate-300 pb-1.5 border-b border-neutral-200 dark:border-slate-900">
            <span>+ Customer Retail Price</span>
            <span className="text-emerald-600 dark:text-emerald-400 font-bold">+${sellingPrice.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-neutral-600 dark:text-slate-400">
            <span>- Landed Supplier COGS (FOB)</span>
            <span className="text-rose-600 dark:text-rose-400">-${cogsFob.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-neutral-600 dark:text-slate-400">
            <span>- Freight & DDP Shipping</span>
            <span className="text-rose-600 dark:text-rose-400">-${shippingDdp.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-neutral-600 dark:text-slate-400">
            <span>- Amazon Category Referral (15%)</span>
            <span className="text-rose-600 dark:text-rose-400">-${referralFee.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-neutral-600 dark:text-slate-400">
            <span>- FBA Pick & Pack Fulfillment Fee</span>
            <span className="text-rose-600 dark:text-rose-400">-${fulfillmentFee.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-neutral-600 dark:text-slate-400">
            <span>- TACoS Ad Buffer ({scenario})</span>
            <span className="text-rose-600 dark:text-rose-400">-${effectivePpc.toFixed(2)}</span>
          </div>
          <div className="flex justify-between text-neutral-900 dark:text-slate-100 font-bold text-sm pt-2 border-t border-neutral-200 dark:border-slate-800">
            <span className="font-sans">Target Net Profit per Unit</span>
            <span className="text-emerald-600 dark:text-emerald-400">+${netProfit.toFixed(2)}</span>
          </div>
        </div>
      </div>

      {netMargin < 20 && (
        <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-500/10 border border-rose-300 dark:border-rose-500/30 text-rose-950 dark:text-rose-300 text-xs flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h5 className="font-bold text-rose-950 dark:text-rose-200">Financial Gatekeeper Warning</h5>
            <p className="leading-relaxed">
              Net margin is currently below the mandatory 20% launch threshold. Consider renegotiating supplier FOB cost or adjusting retail pricing before proceeding to manufacturing.
            </p>
          </div>
        </div>
      )}
    </SlideOverDrawer>
  );
};
