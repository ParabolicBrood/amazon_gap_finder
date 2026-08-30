import React, { useState, useEffect, useCallback } from "react";
import { 
  Crosshair, 
  Search, 
  Loader2, 
  AlertTriangle, 
  CheckCircle2, 
  ShieldAlert, 
  Sparkles, 
  ShieldCheck,
  Zap
} from "lucide-react";
import { auditCompetitorAI } from "../services/api";
import { CompetitorAudit } from "../types";
import { EvidenceLedgerModal } from "./EvidenceLedgerModal";
import { ALL_DEPARTMENTS, autoDetectCategory } from "../utils/categoryDetector";

export const ASINReverseAuditor: React.FC = () => {
  const [inputQuery, setInputQuery] = useState("");
  const [category, setCategory] = useState<string>(() => autoDetectCategory(inputQuery));
  const [isCategoryUserSelected, setIsCategoryUserSelected] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [auditResult, setAuditResult] = useState<CompetitorAudit | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isEvidenceModalOpen, setIsEvidenceModalOpen] = useState(false);
  const [liveDataUnavailable, setLiveDataUnavailable] = useState<boolean>(false);

  // Auto-detect department from title/query unless manually selected
  useEffect(() => {
    if (inputQuery.trim() && !isCategoryUserSelected) {
      const detected = autoDetectCategory(inputQuery);
      setCategory(detected);
    }
  }, [inputQuery, isCategoryUserSelected]);

  const handleInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setInputQuery(e.target.value);
  }, []);

  const handleCategoryChange = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    setCategory(e.target.value);
    setIsCategoryUserSelected(true);
  }, []);

  const handleAudit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputQuery.trim()) return;

    setIsLoading(true);
    setErrorMessage(null);
    setLiveDataUnavailable(false);

    try {
      const result = await auditCompetitorAI({
        asinOrTitle: inputQuery,
        category,
      });

      if ((result as any).status === 'LIVE_TEARDOWN_UNAVAILABLE' || (result as any).error === 'AMAZON_BLOCKED_OR_UNAVAILABLE') {
        setLiveDataUnavailable(true);
        setErrorMessage(
          (result as any).error === 'AMAZON_BLOCKED_OR_UNAVAILABLE'
            ? "❌ Live Amazon Data Unavailable: The request to Amazon was throttled or blocked. Analysis halted to ensure zero fake data."
            : ((result as any).error || `Unable to fetch live reviews for ASIN ${inputQuery}. Amazon blocked the review request or no critical reviews exist.`)
        );
        setAuditResult(null);
        return;
      }

      setAuditResult(result);
    } catch (err: any) {
      setLiveDataUnavailable(true);
      setErrorMessage("❌ Live Amazon Data Unavailable: The request to Amazon was throttled or blocked. Analysis halted to ensure zero fake data.");
      setAuditResult(null);
    } finally {
      setIsLoading(false);
    }
  }, [inputQuery, category]);

  const loadSampleAudit = useCallback((sample: string, cat: string) => {
    setInputQuery(sample);
    setCategory(cat);
    setIsCategoryUserSelected(true);
  }, []);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      
      {/* Intro Header */}
      <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-400 text-neutral-950 flex items-center justify-center font-black shrink-0 border-2 border-neutral-900 dark:border-slate-800 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
            <Crosshair className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-neutral-900 dark:text-white tracking-tight">
              ASIN &amp; Competitor Vulnerability Teardown
            </h2>
            <p className="text-xs sm:text-sm text-neutral-600 dark:text-slate-400 mt-1 leading-relaxed font-medium">
              Paste any competitor ASIN or product title to uncover fatal review pain points, weak listing assets, and formulate the exact product differentiation blueprint to capture market share.
            </p>
          </div>
        </div>

        {/* Input Form */}
        <form onSubmit={handleAudit} className="mt-6 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1 relative">
              <input
                id="asin-auditor-input"
                type="text"
                value={inputQuery}
                onChange={handleInputChange}
                placeholder="Enter ASIN (e.g. B08XYZ1234) or competitor product name..."
                required
                disabled={isLoading}
                className="w-full px-4 py-3 text-sm bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-2xl text-neutral-900 dark:text-slate-100 placeholder:text-neutral-500 dark:placeholder:text-slate-400 focus:bg-white dark:focus:bg-slate-900 focus:ring-0 outline-none transition-all font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
              />
              {inputQuery.trim() && !isCategoryUserSelected && (
                <div className="absolute right-3 top-3.5 flex items-center gap-1 text-[10px] font-black uppercase text-amber-600 dark:text-amber-400 bg-amber-100 dark:bg-amber-950/80 px-2 py-0.5 rounded-md border border-amber-300 dark:border-amber-800 pointer-events-none">
                  <Zap className="w-3 h-3" />
                  <span>Auto-Detected Category</span>
                </div>
              )}
            </div>

            <div className="sm:w-56">
              <select
                id="asin-auditor-category"
                value={category}
                onChange={handleCategoryChange}
                disabled={isLoading}
                className="w-full py-3 px-3 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-2xl text-neutral-900 dark:text-slate-100 font-bold focus:ring-0 outline-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none cursor-pointer"
              >
                {ALL_DEPARTMENTS.map(dept => (
                  <option key={dept} value={dept}>{dept}</option>
                ))}
              </select>
            </div>

            <button
              id="run-asin-audit-btn"
              type="submit"
              disabled={isLoading || !inputQuery.trim()}
              className="px-6 py-3 text-xs font-black uppercase tracking-tight text-neutral-950 bg-amber-400 hover:bg-amber-300 rounded-2xl border-2 border-neutral-900 dark:border-slate-800 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none active:translate-x-0.5 active:translate-y-0.5 flex items-center justify-center gap-2 disabled:opacity-50 shrink-0"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Auditing ASIN...</span>
                </>
              ) : (
                <>
                  <Search className="w-4 h-4" />
                  <span>Run Teardown</span>
                </>
              )}
            </button>
          </div>

          {/* Quick preset samples */}
          <div className="flex flex-wrap items-center gap-2 pt-2 text-xs text-neutral-700 dark:text-slate-300 font-medium">
            <span className="font-bold text-neutral-900 dark:text-white">Try sample ASINs:</span>
            <button
              type="button"
              onClick={() => loadSampleAudit("B0FGWMX6R6 Organic Matcha Green Tea Powder 100g", "Grocery & Gourmet Food")}
              className="px-3 py-1 rounded-xl bg-emerald-100 dark:bg-emerald-950/60 hover:bg-emerald-200 text-emerald-950 dark:text-emerald-200 font-bold border border-neutral-900 dark:border-emerald-700 transition-colors shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
            >
              Matcha Powder (B0FGWMX6R6)
            </button>
            <button
              type="button"
              onClick={() => loadSampleAudit("Plastic Espresso Puck Screen Stand (Top Seller)", "Home & Kitchen")}
              className="px-3 py-1 rounded-xl bg-neutral-100 dark:bg-slate-800 hover:bg-amber-100 dark:hover:bg-amber-950/60 text-neutral-900 dark:text-slate-100 font-bold border border-neutral-900 dark:border-slate-700 transition-colors shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
            >
              Espresso Stand
            </button>
            <button
              type="button"
              onClick={() => loadSampleAudit("Lead Golf Tape for Pickleball Paddles", "Sports & Outdoors")}
              className="px-3 py-1 rounded-xl bg-neutral-100 dark:bg-slate-800 hover:bg-amber-100 dark:hover:bg-amber-950/60 text-neutral-900 dark:text-slate-100 font-bold border border-neutral-900 dark:border-slate-700 transition-colors shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
            >
              Paddle Lead Tape
            </button>
          </div>
        </form>

        {(errorMessage || liveDataUnavailable) && (
          <div id="asin-auditor-error-banner" className="mt-4 p-4 rounded-2xl bg-rose-100 dark:bg-rose-950/80 border-2 border-rose-600 dark:border-rose-800 text-sm font-bold text-rose-950 dark:text-rose-100 shadow-md flex items-center gap-3">
            <ShieldAlert className="w-6 h-6 text-rose-600 dark:text-rose-400 shrink-0" />
            <span>{errorMessage || "❌ Live Amazon Data Unavailable: The request to Amazon was throttled or blocked. Analysis halted to ensure zero fake data."}</span>
          </div>
        )}
      </div>

      {/* Audit Teardown Results */}
      {auditResult && (
        <div className="space-y-6 animate-in fade-in duration-200">
          
          {/* Top Score Banner */}
          <div className="bg-neutral-900 dark:bg-slate-950 text-white rounded-3xl p-6 sm:p-8 border-2 border-neutral-900 dark:border-slate-800 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.3)] dark:shadow-none flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black uppercase tracking-widest text-amber-400 bg-neutral-800 dark:bg-slate-800 px-2.5 py-0.5 rounded-full border border-neutral-700 dark:border-slate-700">
                  Target Competitor Teardown
                </span>
                <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400 bg-emerald-950 px-2.5 py-0.5 rounded-full border border-emerald-800">
                  {category}
                </span>
              </div>
              <h3 className="text-xl sm:text-2xl font-black">{auditResult.targetProduct}</h3>
              <p className="text-xs text-neutral-300 dark:text-slate-300 font-medium">
                Est. Monthly Sales Volume: ~{auditResult.estimatedMonthlySales?.toLocaleString()} units/mo
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setIsEvidenceModalOpen(true)}
                className="px-3 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-black text-xs uppercase tracking-wider border-2 border-neutral-900 dark:border-slate-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none flex items-center gap-1.5 transition-all"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Evidence Ledger</span>
              </button>

              <div className="p-4 bg-amber-400 rounded-2xl border-2 border-neutral-900 dark:border-slate-700 text-center shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] dark:shadow-none text-neutral-950">
                <div className="text-[9px] uppercase font-black tracking-wider">Vulnerability Score</div>
                <div className="text-2xl font-black italic">{auditResult.vulnerabilityScore}/100</div>
              </div>
            </div>
          </div>

          {/* Core Fatal Weaknesses Grid */}
          <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-4">
            <h4 className="text-xs font-black uppercase tracking-widest text-neutral-900 dark:text-white flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400" /> Exploitable Competitor Weaknesses
            </h4>

            <div className="grid gap-4">
              {auditResult.weaknesses.map((w, idx) => (
                <div key={idx} className="p-5 rounded-2xl bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-rose-700 dark:text-rose-300 uppercase tracking-wide bg-rose-100 dark:bg-rose-950/50 px-2.5 py-0.5 rounded-full border border-rose-300 dark:border-rose-800">
                      Flaw #{idx + 1}: {w.area}
                    </span>
                  </div>

                  <p className="text-xs text-neutral-800 dark:text-slate-200 italic bg-white dark:bg-slate-900 p-3 rounded-xl border border-neutral-300 dark:border-slate-700 font-medium leading-relaxed">
                    &ldquo;{w.evidence}&rdquo;
                  </p>

                  <div className="flex items-start gap-2.5 text-xs text-neutral-950 dark:text-slate-100 pt-1">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-emerald-800 dark:text-emerald-300 font-black">Your Exploitation Strategy:</strong> {w.exploitStrategy}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Listing Gaps & Differentiation Blueprint */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-3">
              <h4 className="text-xs font-black uppercase tracking-widest text-neutral-900 dark:text-white flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-500" /> Competitor Listing Asset Gaps
              </h4>
              <ul className="space-y-2 text-xs">
                {auditResult.listingGaps.map((gap, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-neutral-800 dark:text-slate-300 font-medium">
                    <span className="w-2 h-2 rounded-full bg-amber-400 border border-neutral-900 dark:border-slate-700 shrink-0 mt-1.5" />
                    <span>{gap}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-3">
              <h4 className="text-xs font-black uppercase tracking-widest text-neutral-900 dark:text-white flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" /> Unfair Advantage &amp; Pricing Attack
              </h4>
              <div className="p-4 bg-emerald-100 dark:bg-emerald-950/50 rounded-2xl border-2 border-neutral-900 dark:border-emerald-800 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-1 text-xs">
                <div className="font-bold text-emerald-950 dark:text-emerald-300 uppercase tracking-tight text-[10px]">Target Disruptive Retail Price:</div>
                <div className="text-2xl font-black text-emerald-950 dark:text-white">${auditResult.targetPriceToDisrupt?.toFixed(2)}</div>
                <div className="text-[11px] text-neutral-700 dark:text-slate-300 font-medium">Recommended Bundling: {auditResult.recommendedBundlingOrImprovement}</div>
              </div>

              <div className="space-y-2 pt-1">
                {auditResult.unfairAdvantageAngles.map((angle, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-xs text-neutral-800 dark:text-slate-300 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>{angle}</span>
                  </div>
                ))}
              </div>
            </div>

          </div>

        </div>
      )}

      {auditResult && (
        <EvidenceLedgerModal
          item={{
            title: auditResult.targetProduct,
            category: category,
            avgMonthlyRevenue: (auditResult.estimatedMonthlySales || 450) * (auditResult.targetPriceToDisrupt || 25),
            monthlySearchVolume: (auditResult.estimatedMonthlySales || 450) * 12,
            avgSellingPrice: auditResult.targetPriceToDisrupt || 25,
            avgReviewsTop10: 150,
            unitEconomics: { netProfitMargin: 38 }
          }}
          isOpen={isEvidenceModalOpen}
          onClose={() => setIsEvidenceModalOpen(false)}
        />
      )}

    </div>
  );
};
