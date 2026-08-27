import React, { useState } from "react";
import { Search, Tag, CheckCircle2, AlertTriangle, ExternalLink, Filter } from "lucide-react";
import { SlideOverDrawer } from "../common/SlideOverDrawer";

interface SerpMatchesDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  keyword?: string;
  monthlyVolume?: number;
  notInTitlePercent?: number;
}

export const SerpMatchesDrawer: React.FC<SerpMatchesDrawerProps> = ({
  isOpen,
  onClose,
  keyword = "bamboo matcha whisk",
  monthlyVolume = 48500,
  notInTitlePercent = 72,
}) => {
  const [filterType, setFilterType] = useState<"all" | "missing" | "exact">("all");

  // Mock SERP page 1 listings analysis
  const mockSerpListings = [
    {
      asin: "B089X1K9PL",
      brand: "ZenMatcha",
      title: "Handcrafted Whisk Tool with 100 Tines - Traditional Tea Maker",
      rank: 1,
      price: 24.99,
      reviews: 1420,
      exactMatch: false,
      normalizedMatch: true,
      missingTerms: ["bamboo", "matcha"],
      sponsored: true,
    },
    {
      asin: "B07K3M99X2",
      brand: "JadeLeaf",
      title: "Authentic Bamboo Chasen for Traditional Tea Ceremony",
      rank: 2,
      price: 18.95,
      reviews: 3890,
      exactMatch: false,
      normalizedMatch: true,
      missingTerms: ["matcha", "whisk"],
      sponsored: false,
    },
    {
      asin: "B0912Z88QL",
      brand: "Tealyra",
      title: "Bamboo Matcha Whisk (Chasen) - 80 Pronged Golden Bamboo",
      rank: 3,
      price: 16.50,
      reviews: 210,
      exactMatch: true,
      normalizedMatch: true,
      missingTerms: [],
      sponsored: false,
    },
    {
      asin: "B08W7721MN",
      brand: "MatchaDNA",
      title: "Japanese Style Tea Frother Tool - Eco Friendly Natural Wooden Strainer",
      rank: 4,
      price: 21.99,
      reviews: 84,
      exactMatch: false,
      normalizedMatch: false,
      missingTerms: ["bamboo", "matcha", "whisk"],
      sponsored: false,
    },
    {
      asin: "B07H89KLP1",
      brand: "CraftTea Co",
      title: "Traditional 100-Prong Bamboo Whisk for Powdered Green Tea",
      rank: 5,
      price: 19.99,
      reviews: 340,
      exactMatch: false,
      normalizedMatch: true,
      missingTerms: ["matcha"],
      sponsored: true,
    },
  ];

  const filteredListings = mockSerpListings.filter((item) => {
    if (filterType === "missing") return !item.exactMatch;
    if (filterType === "exact") return item.exactMatch;
    return true;
  });

  return (
    <SlideOverDrawer
      isOpen={isOpen}
      onClose={onClose}
      title="SERP Title Match & Buyer Intent Inspection"
      subtitle={`Target Phrase: "${keyword}" • ${monthlyVolume.toLocaleString()} searches/mo`}
      icon={<Search className="w-5 h-5 text-indigo-400" />}
      badge={
        <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/30 text-xs font-black uppercase">
          {notInTitlePercent}% Title Relevancy Void
        </span>
      }
    >
      {/* Hero Title Gap Index */}
      <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 space-y-4">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-slate-400 uppercase tracking-wider">
            Page 1 Exact Match Distribution
          </span>
          <span className="text-xs text-indigo-400 font-bold">16 Page-1 Listings Audited</span>
        </div>

        {/* Coverage Progress Bar */}
        <div className="space-y-1.5">
          <div className="h-3 w-full bg-slate-800 rounded-full overflow-hidden flex">
            <div
              className="bg-emerald-500 h-full transition-all duration-500"
              style={{ width: `${100 - notInTitlePercent}%` }}
              title="Exact Keyword Match in Title"
            />
            <div
              className="bg-amber-500 h-full transition-all duration-500"
              style={{ width: `${Math.round(notInTitlePercent * 0.4)}%` }}
              title="Partial / Normalized Keyword Match"
            />
            <div
              className="bg-rose-500 h-full transition-all duration-500"
              style={{ width: `${Math.round(notInTitlePercent * 0.6)}%` }}
              title="Missing Core Term Gap"
            />
          </div>

          <div className="flex justify-between text-[11px] text-slate-400 font-medium pt-1">
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Exact Match ({100 - notInTitlePercent}%)
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-500" />
              Partial Match ({Math.round(notInTitlePercent * 0.4)}%)
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-rose-500" />
              Missing Gap ({Math.round(notInTitlePercent * 0.6)}%)
            </span>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center justify-between pt-2">
        <span className="text-xs font-bold text-slate-300 flex items-center gap-1.5">
          <Filter className="w-3.5 h-3.5 text-indigo-400" />
          Filter Listings:
        </span>
        <div className="flex gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
          <button
            onClick={() => setFilterType("all")}
            className={`px-3 py-1 rounded-lg font-bold transition-all ${
              filterType === "all"
                ? "bg-indigo-600 text-white shadow-sm"
                : "text-slate-400 hover:text-white"
            }`}
          >
            All (5)
          </button>
          <button
            onClick={() => setFilterType("missing")}
            className={`px-3 py-1 rounded-lg font-bold transition-all ${
              filterType === "missing"
                ? "bg-amber-500 text-slate-950 shadow-sm"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Title Gaps ({mockSerpListings.filter((i) => !i.exactMatch).length})
          </button>
          <button
            onClick={() => setFilterType("exact")}
            className={`px-3 py-1 rounded-lg font-bold transition-all ${
              filterType === "exact"
                ? "bg-emerald-600 text-white shadow-sm"
                : "text-slate-400 hover:text-white"
            }`}
          >
            Exact Matches ({mockSerpListings.filter((i) => i.exactMatch).length})
          </button>
        </div>
      </div>

      {/* SERP Competitor Listings Feed */}
      <div className="space-y-3">
        {filteredListings.map((listing) => (
          <div
            key={listing.asin}
            className="p-4 rounded-2xl bg-slate-950/60 border border-slate-800 hover:border-slate-700 transition-colors space-y-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-slate-800 text-slate-300 text-xs font-bold flex items-center justify-center border border-slate-700">
                  #{listing.rank}
                </span>
                <span className="text-xs font-black text-indigo-400 uppercase tracking-wide">
                  {listing.brand}
                </span>
                {listing.sponsored && (
                  <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 text-[10px] font-bold border border-amber-500/20">
                    Sponsored Ad
                  </span>
                )}
              </div>
              <span className="text-xs font-mono font-bold text-slate-400">
                {listing.asin}
              </span>
            </div>

            <h4 className="text-sm font-semibold text-slate-200 leading-snug">
              {listing.title}
            </h4>

            {/* Match Status & Tags */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-900">
              <div className="flex items-center gap-2">
                {listing.exactMatch ? (
                  <span className="text-xs text-emerald-400 font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Exact Phrase Match
                  </span>
                ) : (
                  <span className="text-xs text-amber-400 font-bold flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5" /> Missing Exact Phrase
                  </span>
                )}
              </div>

              {listing.missingTerms.length > 0 && (
                <div className="flex items-center gap-1 text-[11px]">
                  <span className="text-slate-500">Missing tags:</span>
                  {listing.missingTerms.map((term) => (
                    <span
                      key={term}
                      className="px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-300 font-mono text-[10px] border border-rose-500/20"
                    >
                      +{term}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
              <span>Price: <strong className="text-white">${listing.price}</strong></span>
              <span>Reviews: <strong className="text-white">{listing.reviews.toLocaleString()}</strong></span>
            </div>
          </div>
        ))}
      </div>

      {/* Action Prompt */}
      <div className="p-4 rounded-2xl bg-indigo-950/40 border border-indigo-500/30 text-indigo-200 text-xs space-y-2">
        <h5 className="font-bold text-white flex items-center gap-1.5">
          <Tag className="w-4 h-4 text-amber-400" /> Actionable Title Optimization Formula
        </h5>
        <p className="leading-relaxed">
          Front-load exact keyword phrase <strong>"{keyword}"</strong> within the first 60 characters of your listing title to instantly capture indexing priority and capture organic click-through rate over generic competitors.
        </p>
      </div>
    </SlideOverDrawer>
  );
};
