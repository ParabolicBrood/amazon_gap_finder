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
  Info
} from "lucide-react";
import { 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell, 
  Tooltip as RechartsTooltip, 
  Legend 
} from "recharts";

export const FBAStandaloneCalculator: React.FC = () => {
  const [productTitle, setProductTitle] = useState("Custom Private Label Product");
  const [retailPrice, setRetailPrice] = useState(29.99);
  const [cogsFOB, setCogsFOB] = useState(4.50);
  const [weightLbs, setWeightLbs] = useState(0.85);
  const [shippingRatePerLb, setShippingRatePerLb] = useState(2.20); // DDP sea freight per lb
  const [ppcBudgetPerSale, setPpcBudgetPerSale] = useState(2.50);
  const [monthlyUnits, setMonthlyUnits] = useState(500);

  // Amazon FBA Fee Calculation estimation based on size & weight
  const referralFee = retailPrice * 0.15; // standard 15%
  const shippingDDP = weightLbs * shippingRatePerLb;
  
  // Standard FBA Fulfillment Fee tiers (US 2026 approximate guidelines)
  let fbaPickPack = 3.86;
  let sizeTier = "Small standard-size (≤ 1 lb)";
  if (weightLbs > 1 && weightLbs <= 2) {
    fbaPickPack = 4.75;
    sizeTier = "Large standard-size (1 to 2 lbs)";
  } else if (weightLbs > 2 && weightLbs <= 3) {
    fbaPickPack = 5.40;
    sizeTier = "Large standard-size (2 to 3 lbs)";
  } else if (weightLbs > 3) {
    fbaPickPack = 6.20 + (weightLbs - 3) * 0.40;
    sizeTier = "Large standard / Oversize (> 3 lbs)";
  }

  const totalCostUnit = cogsFOB + shippingDDP + referralFee + fbaPickPack + ppcBudgetPerSale;
  const netProfitUnit = Math.max(0, retailPrice - totalCostUnit);
  const netMarginPct = (netProfitUnit / (retailPrice || 1)) * 100;
  const roiPct = (netProfitUnit / (cogsFOB + shippingDDP || 1)) * 100;
  const totalMonthlyRevenue = retailPrice * monthlyUnits;
  const totalMonthlyProfit = netProfitUnit * monthlyUnits;
  const initialBatchCost = (cogsFOB + shippingDDP) * 500;

  const chartData = [
    { name: "Factory Cost (FOB)", value: Number(cogsFOB.toFixed(2)), color: "#f59e0b" },
    { name: "Freight Shipping", value: Number(shippingDDP.toFixed(2)), color: "#3b82f6" },
    { name: "Amazon Referral Fee (15%)", value: Number(referralFee.toFixed(2)), color: "#8b5cf6" },
    { name: "FBA Pick & Pack Fee", value: Number(fbaPickPack.toFixed(2)), color: "#64748b" },
    { name: "PPC Ad Spend", value: Number(ppcBudgetPerSale.toFixed(2)), color: "#ec4899" },
    { name: "Net Profit", value: Number(netProfitUnit.toFixed(2)), color: "#10b981" },
  ];

  const resetDefaults = () => {
    setProductTitle("Custom Private Label Product");
    setRetailPrice(29.99);
    setCogsFOB(4.50);
    setWeightLbs(0.85);
    setShippingRatePerLb(2.20);
    setPpcBudgetPerSale(2.50);
    setMonthlyUnits(500);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      
      {/* Header */}
      <div className="bg-white border-2 border-neutral-900 rounded-3xl p-6 sm:p-8 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-400 text-neutral-950 flex items-center justify-center font-black shrink-0 border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
            <Calculator className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-neutral-900 tracking-tight">
              Amazon FBA Unit Economics &amp; Margin Simulator
            </h2>
            <p className="text-xs sm:text-sm text-neutral-600 mt-1 leading-relaxed font-medium">
              Model factory quotes, sea freight rates, Amazon pick &amp; pack fees, and PPC acquisition targets to determine true bottom-line profitability before ordering samples.
            </p>
          </div>
        </div>

        <button
          onClick={resetDefaults}
          className="p-2.5 rounded-2xl bg-neutral-100 hover:bg-neutral-200 text-neutral-900 text-xs font-black uppercase border-2 border-neutral-900 flex items-center gap-1.5 transition-colors shrink-0 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-0.5 active:translate-y-0.5"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Reset</span>
        </button>
      </div>

      {/* Main Grid: Controls + Live Results */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Controls Column */}
        <div className="lg:col-span-6 bg-white border-2 border-neutral-900 rounded-3xl p-6 sm:p-7 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-5">
          <h3 className="text-xs font-black uppercase tracking-widest text-neutral-900 pb-2 border-b-2 border-neutral-900">
            Product Cost &amp; Logistics Parameters
          </h3>

          {/* Product Name */}
          <div className="space-y-1">
            <label className="block text-xs font-bold text-neutral-800">Product Concept Title</label>
            <input
              type="text"
              value={productTitle}
              onChange={(e) => setProductTitle(e.target.value)}
              className="w-full px-3.5 py-2.5 text-xs bg-neutral-50 border-2 border-neutral-900 rounded-xl text-neutral-900 font-bold focus:bg-white focus:ring-0 outline-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
            />
          </div>

          {/* Selling Price */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-neutral-700">Retail Selling Price ($):</span>
              <strong className="text-neutral-900 font-black">${retailPrice.toFixed(2)}</strong>
            </div>
            <input
              type="range"
              min={10}
              max={150}
              step={0.5}
              value={retailPrice}
              onChange={(e) => setRetailPrice(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </div>

          {/* Factory FOB */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-neutral-700">Factory Sourcing Cost / FOB ($):</span>
              <strong className="text-neutral-900 font-black">${cogsFOB.toFixed(2)}</strong>
            </div>
            <input
              type="range"
              min={1}
              max={50}
              step={0.25}
              value={cogsFOB}
              onChange={(e) => setCogsFOB(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </div>

          {/* Package Weight */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-neutral-700">Packaged Weight (lbs):</span>
              <strong className="text-neutral-900 font-black">{weightLbs.toFixed(2)} lbs</strong>
            </div>
            <input
              type="range"
              min={0.1}
              max={10}
              step={0.05}
              value={weightLbs}
              onChange={(e) => setWeightLbs(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
            <div className="text-[11px] text-neutral-600 font-bold bg-neutral-100 p-2 rounded-xl border border-neutral-300">
              Tier: {sizeTier} &rarr; FBA Fee: ${fbaPickPack.toFixed(2)}
            </div>
          </div>

          {/* Sea/Air Freight Rate */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-neutral-700">DDP Freight Rate ($/lb):</span>
              <strong className="text-neutral-900 font-black">${shippingRatePerLb.toFixed(2)}/lb (${shippingDDP.toFixed(2)}/unit)</strong>
            </div>
            <input
              type="range"
              min={1}
              max={8}
              step={0.1}
              value={shippingRatePerLb}
              onChange={(e) => setShippingRatePerLb(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </div>

          {/* PPC Target */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-neutral-700">Blended PPC Ad Spend / Unit ($):</span>
              <strong className="text-neutral-900 font-black">${ppcBudgetPerSale.toFixed(2)}</strong>
            </div>
            <input
              type="range"
              min={0}
              max={15}
              step={0.25}
              value={ppcBudgetPerSale}
              onChange={(e) => setPpcBudgetPerSale(Number(e.target.value))}
              className="w-full accent-amber-500"
            />
          </div>

          {/* Monthly Unit Target */}
          <div className="pt-3 border-t-2 border-neutral-200 space-y-1">
            <div className="flex justify-between text-xs font-semibold">
              <span className="text-neutral-700">Target Monthly Unit Sales:</span>
              <strong className="text-neutral-900 font-black">{monthlyUnits} units / month</strong>
            </div>
            <input
              type="range"
              min={100}
              max={3000}
              step={50}
              value={monthlyUnits}
              onChange={(e) => setMonthlyUnits(Number(e.target.value))}
              className="w-full accent-emerald-600"
            />
          </div>

        </div>

        {/* Results Column */}
        <div className="lg:col-span-6 space-y-5">
          
          {/* KPI Dashboard Cards */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-emerald-100 border-2 border-neutral-900 rounded-3xl p-4 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">
              <div className="text-[9px] font-black text-emerald-950 uppercase tracking-widest">Net Profit / Unit</div>
              <div className="text-2xl font-black text-emerald-950 mt-0.5">${netProfitUnit.toFixed(2)}</div>
              <div className="text-[11px] text-emerald-800 mt-1 font-black">{netMarginPct.toFixed(1)}% Net Margin</div>
            </div>

            <div className="bg-neutral-900 text-white rounded-3xl p-4 border-2 border-neutral-900 shadow-[3px_3px_0px_0px_rgba(0,0,0,0.3)]">
              <div className="text-[9px] font-black text-neutral-400 uppercase tracking-widest">Monthly Net Cashflow</div>
              <div className="text-2xl font-black text-amber-400 mt-0.5">${Math.round(totalMonthlyProfit).toLocaleString()}</div>
              <div className="text-[11px] text-neutral-300 mt-1 font-semibold">At {monthlyUnits} units/mo</div>
            </div>

            <div className="bg-white border-2 border-neutral-900 rounded-3xl p-4 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">
              <div className="text-[9px] font-black text-neutral-600 uppercase tracking-widest">Inventory ROI %</div>
              <div className="text-xl font-black text-neutral-900 mt-0.5">{roiPct.toFixed(0)}%</div>
              <div className="text-[11px] text-neutral-600 mt-1 font-medium">Return on Landed COGS</div>
            </div>

            <div className="bg-amber-100 border-2 border-neutral-900 rounded-3xl p-4 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">
              <div className="text-[9px] font-black text-amber-950 uppercase tracking-widest">First Batch (500u)</div>
              <div className="text-xl font-black text-neutral-900 mt-0.5">${Math.round(initialBatchCost).toLocaleString()}</div>
              <div className="text-[11px] text-amber-900 mt-1 font-bold">COGS + Freight DDP</div>
            </div>
          </div>

          {/* Donut Chart */}
          <div className="bg-white border-2 border-neutral-900 rounded-3xl p-5 sm:p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-3">
            <h4 className="text-xs font-black uppercase tracking-widest text-neutral-900">
              Unit Economics Allocation (${retailPrice.toFixed(2)} Sale)
            </h4>

            <div className="h-48 w-full flex items-center justify-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={chartData}
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={72}
                    paddingAngle={3}
                    dataKey="value"
                  >
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <RechartsTooltip formatter={(val: any) => [`$${Number(val).toFixed(2)}`, "Cost / Profit"]} />
                  <Legend layout="horizontal" verticalAlign="bottom" align="center" wrapperStyle={{ fontSize: "10px", fontWeight: "700" }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Summary Box */}
          <div className="p-5 bg-amber-100 border-2 border-neutral-900 rounded-3xl text-xs space-y-1.5 text-neutral-950 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">
            <div className="font-black flex items-center gap-2 text-sm uppercase tracking-tight text-neutral-950">
              <Sparkles className="w-4 h-4 text-amber-600" /> Amazon FBA Margin Rule of Thumb
            </div>
            <p className="text-neutral-800 leading-relaxed font-medium">
              Target products with at least <strong className="font-black text-neutral-950">35% Net Profit Margin</strong> and <strong className="font-black text-neutral-950">150%+ ROI</strong> to withstand temporary PPC bid spikes and aggressive seasonal discounts.
            </p>
          </div>

        </div>

      </div>

    </div>
  );
};
