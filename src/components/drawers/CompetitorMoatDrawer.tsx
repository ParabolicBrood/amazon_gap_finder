import React from "react";
import { Shield, Users, BarChart2, Star, Award, TrendingUp } from "lucide-react";
import { SlideOverDrawer } from "../common/SlideOverDrawer";

interface CompetitorMoatDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  avgReviewsTop10?: number;
  adDensityPercent?: number;
}

export const CompetitorMoatDrawer: React.FC<CompetitorMoatDrawerProps> = ({
  isOpen,
  onClose,
  title = "Bamboo Matcha Whisk (Relevancy Gap)",
  avgReviewsTop10 = 145,
  adDensityPercent = 25,
}) => {
  const mockCompetitors = [
    {
      asin: "B0912Z88QL",
      brand: "Tealyra",
      title: "Bamboo Matcha Whisk (Chasen) - 80 Pronged",
      price: 16.50,
      reviews: 210,
      rating: 4.6,
      marketSharePercent: 28,
      moatLevel: "Low Moat",
    },
    {
      asin: "B07K3M99X2",
      brand: "JadeLeaf",
      title: "Authentic Bamboo Chasen for Tea Ceremony",
      price: 18.95,
      reviews: 3890,
      rating: 4.8,
      marketSharePercent: 42,
      moatLevel: "High Moat",
    },
    {
      asin: "B089X1K9PL",
      brand: "ZenMatcha",
      title: "Handcrafted Whisk Tool with 100 Tines",
      price: 24.99,
      reviews: 1420,
      rating: 4.4,
      marketSharePercent: 18,
      moatLevel: "Moderate",
    },
    {
      asin: "B08W7721MN",
      brand: "MatchaDNA",
      title: "Japanese Style Tea Frother Tool",
      price: 21.99,
      reviews: 84,
      rating: 4.1,
      marketSharePercent: 12,
      moatLevel: "Low Moat",
    },
  ];

  const moatTier =
    avgReviewsTop10 < 150
      ? { label: "Low Entry Moat", color: "text-emerald-400 bg-emerald-500/10 border-emerald-500/30", desc: "Easily accessible for new entrants (< 150 avg reviews)." }
      : avgReviewsTop10 <= 500
      ? { label: "Moderate Moat", color: "text-amber-400 bg-amber-500/10 border-amber-500/30", desc: "Requires targeted launch campaign and ~30-50 initial reviews." }
      : { label: "High Moat", color: "text-rose-400 bg-rose-500/10 border-rose-500/30", desc: "Extremely entrenched competitors with thousands of reviews." };

  return (
    <SlideOverDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="Competitive Moat & SERP Density Audit"
      subtitle={`Niche Focus: ${title}`}
      icon={<Shield className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />}
      badge={
        <span className={`px-2.5 py-0.5 rounded-full border text-xs font-black uppercase ${moatTier.color}`}>
          {moatTier.label}
        </span>
      }
    >
      {/* Moat Tier Summary Card */}
      <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-slate-950 border border-neutral-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-neutral-600 dark:text-slate-400 uppercase tracking-wider">
            SERP Review Moat Assessment
          </span>
          <span className="text-xs font-bold text-neutral-700 dark:text-slate-300">
            Avg Reviews: <strong className="text-neutral-900 dark:text-white">{avgReviewsTop10}</strong>
          </span>
        </div>
        <p className="text-xs text-neutral-700 dark:text-slate-300 leading-relaxed font-medium">
          {moatTier.desc}
        </p>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-3 gap-3">
        <div className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-slate-950/70 border border-neutral-200 dark:border-slate-800 text-center">
          <span className="text-[10px] font-bold text-neutral-500 dark:text-slate-400 uppercase">Top 10 Avg Revs</span>
          <div className="text-xl font-black text-neutral-900 dark:text-white mt-1">{avgReviewsTop10}</div>
        </div>
        <div className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-slate-950/70 border border-neutral-200 dark:border-slate-800 text-center">
          <span className="text-[10px] font-bold text-neutral-500 dark:text-slate-400 uppercase">Sponsored Ad Density</span>
          <div className="text-xl font-black text-amber-600 dark:text-amber-400 mt-1">{adDensityPercent}%</div>
        </div>
        <div className="p-3.5 rounded-2xl bg-neutral-50 dark:bg-slate-950/70 border border-neutral-200 dark:border-slate-800 text-center">
          <span className="text-[10px] font-bold text-neutral-500 dark:text-slate-400 uppercase">Price Dispersion</span>
          <div className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-1">$16 - $25</div>
        </div>
      </div>

      {/* Brand Concentration Breakdown */}
      <div className="p-5 rounded-2xl bg-neutral-50 dark:bg-slate-950/70 border border-neutral-200 dark:border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold text-neutral-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
            <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400" /> Brand Concentration & Click-Share (HHI)
          </h4>
          <span className="text-[10px] font-bold text-neutral-600 dark:text-slate-400 bg-neutral-200 dark:bg-slate-900 px-2 py-0.5 rounded-full border border-neutral-300 dark:border-slate-800">
            Fragmented Market
          </span>
        </div>

        <div className="space-y-3">
          {mockCompetitors.map((comp) => (
            <div key={comp.asin} className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="font-bold text-neutral-800 dark:text-slate-200">{comp.brand} ({comp.asin})</span>
                <span className="font-mono text-indigo-600 dark:text-indigo-400 font-bold">{comp.marketSharePercent}% share</span>
              </div>
              <div className="h-2 w-full bg-neutral-200 dark:bg-slate-900 rounded-full overflow-hidden">
                <div
                  className="bg-indigo-500 h-full rounded-full transition-all duration-500"
                  style={{ width: `${comp.marketSharePercent}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Top Competitor Table */}
      <div className="p-5 rounded-2xl bg-neutral-50 dark:bg-slate-950/80 border border-neutral-200 dark:border-slate-800 space-y-3">
        <h4 className="text-xs font-bold text-neutral-700 dark:text-slate-300 uppercase tracking-wider flex items-center gap-1.5">
          <BarChart2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> Top Page-1 Competitor Breakdown
        </h4>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-neutral-700 dark:text-slate-300">
            <thead>
              <tr className="border-b border-neutral-200 dark:border-slate-800 text-[10px] font-bold uppercase text-neutral-500 dark:text-slate-500">
                <th className="pb-2">Brand / ASIN</th>
                <th className="pb-2">Price</th>
                <th className="pb-2">Reviews</th>
                <th className="pb-2">Rating</th>
                <th className="pb-2 text-right">Moat Level</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 dark:divide-slate-900">
              {mockCompetitors.map((comp) => (
                <tr key={comp.asin} className="hover:bg-neutral-100 dark:hover:bg-slate-900/40 transition-colors">
                  <td className="py-2.5 font-medium text-neutral-900 dark:text-white">
                    {comp.brand} <span className="text-neutral-500 dark:text-slate-500 text-[10px]">({comp.asin})</span>
                  </td>
                  <td className="py-2.5 font-mono text-emerald-600 dark:text-emerald-400 font-bold">${comp.price.toFixed(2)}</td>
                  <td className="py-2.5 font-mono">{comp.reviews.toLocaleString()}</td>
                  <td className="py-2.5 font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                    <Star className="w-3 h-3 fill-amber-400 text-amber-500" /> {comp.rating}
                  </td>
                  <td className="py-2.5 text-right font-bold text-indigo-600 dark:text-indigo-400">{comp.moatLevel}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Strategic Playbook Tip */}
      <div className="p-4 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-500/30 text-emerald-950 dark:text-emerald-200 text-xs space-y-2">
        <h5 className="font-bold text-emerald-950 dark:text-white flex items-center gap-1.5">
          <Award className="w-4 h-4 text-amber-500" /> Market Penetration Strategy
        </h5>
        <p className="leading-relaxed">
          With top-10 average reviews sitting below 150 and no single brand owning over 50% click share, entering at $28.99 with high-density premium packaging offers a clear path to page-1 organic rank within 30 days.
        </p>
      </div>
    </SlideOverDrawer>
  );
};
