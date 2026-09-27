import React, { useState, useEffect } from "react";
import { 
  Sparkles, 
  X, 
  Search, 
  ArrowRight, 
  Loader2, 
  CheckCircle2, 
  TrendingUp, 
  AlertCircle,
  ShieldAlert,
  Lightbulb
} from "lucide-react";
import confetti from "canvas-confetti";
import { scanNicheAI } from "../services/api";
import { NicheOpportunity } from "../types";
import { SecureAnalysisProgressPanel } from "./common/SecureAnalysisProgressPanel";

interface AIGapScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onNichesDiscovered: (newNiches: NicheOpportunity[]) => void;
}

const PRESET_IDEAS = [
  "Ergonomic mechanical keyboard accessories",
  "Zero-plastic silicone-free baby weaning gear",
  "Pickleball training & grip durability tools",
  "Specialty espresso extraction & puck screen storage",
  "Camping & travel gear for senior dogs",
  "Heat-proof ceramic vanity hair tool holders",
  "Drywall & electrician tactical holster gear",
  "Cast iron skillet & carbon steel solid seasoning",
];

export const AIGapScannerModal: React.FC<AIGapScannerModalProps> = ({
  isOpen,
  onClose,
  onNichesDiscovered,
}) => {
  const [query, setQuery] = useState("");

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;
  const [category, setCategory] = useState("Home & Kitchen");
  const [priceRange, setPriceRange] = useState("$25 - $50");
  const [minMargin, setMinMargin] = useState("40%");
  const [isLoading, setIsLoading] = useState(false);
  const [scanStep, setScanStep] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isOutOfCredits, setIsOutOfCredits] = useState<boolean>(false);

  const handleScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setIsLoading(true);
    setErrorMessage(null);
    setIsOutOfCredits(false);
    setScanStep("Querying Amazon marketplace search volumes & demand signals...");

    try {
      setTimeout(() => {
        setScanStep("Mining competitor 1-star reviews & customer complaints...");
      }, 1200);

      setTimeout(() => {
        setScanStep("Simulating FBA pick/pack fees & calculating net margins...");
      }, 2400);

      const results = await scanNicheAI({
        query,
        category,
        targetPriceRange: priceRange,
        minMargin,
      });

      if (results && results.length > 0) {
        try {
          const currentUsed = parseInt(localStorage.getItem('amz_scan_credits_used') || '1', 10);
          const newUsed = currentUsed + 1;
          localStorage.setItem('amz_scan_credits_used', newUsed.toString());
          window.dispatchEvent(new Event('scan_completed'));
        } catch {
          // ignore
        }

        try {
          confetti({
            particleCount: 80,
            spread: 60,
            origin: { y: 0.6 },
          });
        } catch {
          // ignore if canvas-confetti error in frame
        }

        onNichesDiscovered(results);
        onClose();
      } else {
        setErrorMessage("No opportunities found for this query. Try a broader search term.");
      }
    } catch (err: any) {
      const msg = err.message || "";
      if (msg.includes("402") || msg.includes("OUT_OF_CREDITS") || msg.includes("Payment Required") || msg.includes("limit")) {
        setIsOutOfCredits(true);
        setErrorMessage("Daily scan limit reached (402 Payment Required). Upgrade to Pro for unlimited searches.");
      } else {
        setErrorMessage(msg || "Failed to scan niches. Please try again.");
      }
    } finally {
      setIsLoading(false);
      setScanStep("");
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-gap-scanner-modal-title"
      className="fixed inset-0 z-50 overflow-y-auto bg-neutral-950/80 backdrop-blur-sm dark:bg-black/85 flex items-center justify-center p-4"
    >
      <div 
        id="ai-gap-scanner-modal"
        className="relative bg-white dark:bg-slate-900 text-neutral-900 dark:text-slate-100 w-full max-w-2xl rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] dark:shadow-none border-2 border-neutral-900 dark:border-slate-800 overflow-hidden flex flex-col my-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-6 sm:p-7 bg-neutral-900 dark:bg-slate-950 text-white flex items-start justify-between border-b-2 border-neutral-900 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-amber-400 text-neutral-950 flex items-center justify-center font-black shrink-0 border-2 border-neutral-900 dark:border-amber-500 shadow-[2px_2px_0px_0px_rgba(255,255,255,0.2)] dark:shadow-none">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <h3 id="ai-gap-scanner-modal-title" className="text-lg sm:text-xl font-black tracking-tight text-white">AI Amazon Gap Scanner</h3>
              <p className="text-xs sm:text-sm text-neutral-300 dark:text-slate-400 font-medium mt-0.5">
                Discover underserved micro-niches, unaddressed 1-star flaws, and high-margin product opportunities.
              </p>
            </div>
          </div>

          <button
            id="close-ai-scanner-btn"
            onClick={onClose}
            disabled={isLoading}
            aria-label="Close modal"
            className="p-2 rounded-xl bg-neutral-800 dark:bg-slate-800 border-2 border-neutral-700 dark:border-slate-700 text-neutral-300 dark:text-slate-400 hover:text-white hover:bg-neutral-700 dark:hover:bg-slate-700 transition-colors disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body Form */}
        <form onSubmit={handleScan} className="p-6 sm:p-7 space-y-5">
          {/* Query Input */}
          <div className="space-y-1.5">
            <label htmlFor="ai-scanner-query-input" className="block text-xs font-black uppercase tracking-wider text-neutral-900 dark:text-slate-100">
              Niche Seed Idea, Problem, or Target Demographic <span className="text-rose-600 dark:text-rose-400">*</span>
            </label>
            <div className="relative">
              <input
                id="ai-scanner-query-input"
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. coffee accessories for travel, non-slip dog car ramp, ergonomic crochet hooks..."
                disabled={isLoading}
                required
                className="w-full px-4 py-3 text-sm bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-2xl text-neutral-900 dark:text-slate-100 placeholder:text-neutral-500 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-950 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none transition-all font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
              />
            </div>
          </div>

          {/* Quick Preset Ideas Chips */}
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs text-neutral-700 dark:text-slate-300 font-black uppercase tracking-wide">
              <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
              <span>Or click a high-potential seed idea:</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {PRESET_IDEAS.map((idea, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setQuery(idea)}
                  disabled={isLoading}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-neutral-100 dark:bg-slate-800 hover:bg-amber-100 dark:hover:bg-amber-900/40 text-neutral-900 dark:text-slate-100 border-2 border-neutral-900 dark:border-slate-700 transition-all text-left shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none active:translate-x-0.5 active:translate-y-0.5 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
                >
                  {idea}
                </button>
              ))}
            </div>
          </div>

          {/* Configuration Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t-2 border-neutral-200 dark:border-slate-800">
            <div>
              <label htmlFor="ai-scanner-category-select" className="block text-[10px] font-black text-neutral-800 dark:text-slate-300 uppercase tracking-wider mb-1">
                Category
              </label>
              <select
                id="ai-scanner-category-select"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                disabled={isLoading}
                className="w-full text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl p-2.5 text-neutral-900 dark:text-slate-100 font-bold focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
              >
                <option value="Home & Kitchen">Home & Kitchen</option>
                <option value="Sports & Outdoors">Sports & Outdoors</option>
                <option value="Kitchen & Dining">Kitchen & Dining</option>
                <option value="Office Products">Office Products</option>
                <option value="Beauty & Personal Care">Beauty & Personal Care</option>
                <option value="Tools & Home Improvement">Tools & Home Improvement</option>
                <option value="Baby Products">Baby Products</option>
                <option value="Musical Instruments">Musical Instruments</option>
                <option value="Patio, Lawn & Garden">Patio, Lawn & Garden</option>
                <option value="Pet Supplies">Pet Supplies</option>
              </select>
            </div>

            <div>
              <label htmlFor="ai-scanner-price-select" className="block text-[10px] font-black text-neutral-800 dark:text-slate-300 uppercase tracking-wider mb-1">
                Target Selling Price
              </label>
              <select
                id="ai-scanner-price-select"
                value={priceRange}
                onChange={(e) => setPriceRange(e.target.value)}
                disabled={isLoading}
                className="w-full text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl p-2.5 text-neutral-900 dark:text-slate-100 font-bold focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
              >
                <option value="$15 - $30">$15 - $30 (Impulse Buy)</option>
                <option value="$25 - $50">$25 - $50 (FBA Sweet Spot)</option>
                <option value="$50 - $100">$50 - $100 (Premium Margin)</option>
                <option value="$100+">$100+ (High Ticket)</option>
              </select>
            </div>

            <div>
              <label htmlFor="ai-scanner-margin-select" className="block text-[10px] font-black text-neutral-800 dark:text-slate-300 uppercase tracking-wider mb-1">
                Minimum Net Margin
              </label>
              <select
                id="ai-scanner-margin-select"
                value={minMargin}
                onChange={(e) => setMinMargin(e.target.value)}
                disabled={isLoading}
                className="w-full text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl p-2.5 text-neutral-900 dark:text-slate-100 font-bold focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
              >
                <option value="35%">≥ 35% Net Profit</option>
                <option value="40%">≥ 40% Net Profit</option>
                <option value="45%">≥ 45% Net Profit</option>
                <option value="50%">≥ 50% High Margin</option>
              </select>
            </div>
          </div>

          {/* Status & Continuous Secure Analysis Feedback */}
          {isLoading && (
            <SecureAnalysisProgressPanel
              isAnalyzing={isLoading}
              isComplete={false}
              stages={[
                { id: "init", label: "Connecting to secure proxy infrastructure..." },
                { id: "market", label: "Retrieving live marketplace data..." },
                { id: "serp", label: "Analyzing Page 1 competitors & title gaps..." },
                { id: "reviews", label: "Mining competitor 1-star customer complaints..." },
                { id: "econ", label: "Running unit economics & risk models..." }
              ]}
            />
          )}

          {isOutOfCredits ? (
            <div className="p-5 rounded-2xl bg-amber-50 border-2 border-neutral-900 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-3">
              <div className="flex items-center gap-3 text-amber-900">
                <ShieldAlert className="w-6 h-6 shrink-0 text-amber-600" />
                <h4 className="font-black text-sm uppercase tracking-tight">Daily Limit Reached (402 Payment Required)</h4>
              </div>
              <p className="text-xs text-neutral-700 font-medium leading-relaxed">
                You have reached your daily free scan limit. To continue running unlimited protected proxy Amazon scans and 1688 sourcing analysis, upgrade to Pro for $29.99/mo.
              </p>
              <button
                type="button"
                onClick={() => alert("Redirecting to Stripe Secure Checkout ($29.99/mo)...")}
                className="w-full py-3 bg-purple-600 hover:bg-purple-500 text-white font-black uppercase text-xs tracking-wider rounded-xl border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all flex items-center justify-center gap-2"
              >
                <span>Upgrade to Pro ($29.99/mo) &rarr;</span>
              </button>
            </div>
          ) : errorMessage ? (
            <div className="p-3.5 rounded-2xl bg-rose-100 border-2 border-neutral-900 text-xs text-rose-950 font-bold flex items-center gap-2 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          ) : null}

          {/* Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t-2 border-neutral-200">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-4 py-2.5 text-xs font-black uppercase text-neutral-700 hover:text-neutral-950 rounded-xl transition-colors disabled:opacity-50"
            >
              Cancel
            </button>

            <button
              id="submit-ai-scan-btn"
              type="submit"
              disabled={isLoading || !query.trim()}
              className="px-6 py-3 text-xs font-black uppercase text-neutral-950 bg-amber-400 hover:bg-amber-300 rounded-2xl border-2 border-neutral-900 transition-all shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed active:translate-x-0.5 active:translate-y-0.5"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span>Validating Credits &amp; Scraping...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>Run Scan &rarr;</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
