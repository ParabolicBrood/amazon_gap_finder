import React, { useState } from "react";
import { 
  Crosshair, 
  Search, 
  Loader2, 
  AlertTriangle, 
  CheckCircle2, 
  TrendingUp, 
  ShieldAlert, 
  Sparkles, 
  ArrowRight,
  Layers,
  DollarSign,
  ShieldCheck
} from "lucide-react";
import { auditCompetitorAI } from "../services/api";
import { CompetitorAudit } from "../types";
import { EvidenceLedgerModal } from "./EvidenceLedgerModal";

export const ASINReverseAuditor: React.FC = () => {
  const [inputQuery, setInputQuery] = useState("");
  const [category, setCategory] = useState("Home & Kitchen");
  const [isLoading, setIsLoading] = useState(false);
  const [auditResult, setAuditResult] = useState<CompetitorAudit | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isEvidenceModalOpen, setIsEvidenceModalOpen] = useState(false);

  const handleAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputQuery.trim()) return;

    setIsLoading(true);
    setErrorMessage(null);

    try {
      const result = await auditCompetitorAI({
        asinOrTitle: inputQuery,
        category,
      });
      setAuditResult(result);
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to audit competitor.");
    } finally {
      setIsLoading(false);
    }
  };

  const loadSampleAudit = (sample: string, cat: string) => {
    setInputQuery(sample);
    setCategory(cat);
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      
      {/* Intro Header */}
      <div className="bg-white border-2 border-neutral-900 rounded-3xl p-6 sm:p-8 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-400 text-neutral-950 flex items-center justify-center font-black shrink-0 border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
            <Crosshair className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-neutral-900 tracking-tight">
              ASIN &amp; Competitor Vulnerability Teardown
            </h2>
            <p className="text-xs sm:text-sm text-neutral-600 mt-1 leading-relaxed font-medium">
              Paste any competitor ASIN or product title to uncover fatal review pain points, weak listing assets, and formulate the exact product differentiation blueprint to capture market share.
            </p>
          </div>
        </div>

        {/* Input Form */}
        <form onSubmit={handleAudit} className="mt-6 space-y-4">
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <input
                id="asin-auditor-input"
                type="text"
                value={inputQuery}
                onChange={(e) => setInputQuery(e.target.value)}
                placeholder="Enter ASIN (e.g. B08XYZ1234) or competitor product name..."
                required
                disabled={isLoading}
                className="w-full px-4 py-3 text-sm bg-neutral-50 border-2 border-neutral-900 rounded-2xl text-neutral-900 placeholder:text-neutral-500 focus:bg-white focus:ring-0 outline-none transition-all font-bold shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
              />
            </div>

            <div className="sm:w-48">
              <select
                id="asin-auditor-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                disabled={isLoading}
                className="w-full py-3 px-3 text-xs bg-neutral-50 border-2 border-neutral-900 rounded-2xl text-neutral-900 font-bold focus:ring-0 outline-none shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] cursor-pointer"
              >
                <option value="Home & Kitchen">Home & Kitchen</option>
                <option value="Sports & Outdoors">Sports & Outdoors</option>
                <option value="Kitchen & Dining">Kitchen & Dining</option>
                <option value="Office Products">Office Products</option>
                <option value="Beauty & Personal Care">Beauty & Personal Care</option>
                <option value="Tools & Home Improvement">Tools & Home Improvement</option>
                <option value="Baby Products">Baby Products</option>
                <option value="Musical Instruments">Musical Instruments</option>
              </select>
            </div>

            <button
              id="run-asin-audit-btn"
              type="submit"
              disabled={isLoading || !inputQuery.trim()}
              className="px-6 py-3 text-xs font-black uppercase tracking-tight text-neutral-950 bg-amber-400 hover:bg-amber-300 rounded-2xl border-2 border-neutral-900 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-0.5 active:translate-y-0.5 flex items-center justify-center gap-2 disabled:opacity-50 shrink-0"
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
          <div className="flex flex-wrap items-center gap-2 pt-2 text-xs text-neutral-700 font-medium">
            <span className="font-bold text-neutral-900">Try sample ASINs:</span>
            <button
              type="button"
              onClick={() => loadSampleAudit("Plastic Espresso Puck Screen Stand (Top Seller)", "Home & Kitchen")}
              className="px-3 py-1 rounded-xl bg-neutral-100 hover:bg-amber-100 text-neutral-900 font-bold border border-neutral-900 transition-colors shadow-[1px_1px_0px_0px_rgba(0,0,0,1)]"
            >
              Espresso Stand
            </button>
            <button
              type="button"
              onClick={() => loadSampleAudit("Lead Golf Tape for Pickleball Paddles", "Sports & Outdoors")}
              className="px-3 py-1 rounded-xl bg-neutral-100 hover:bg-amber-100 text-neutral-900 font-bold border border-neutral-900 transition-colors shadow-[1px_1px_0px_0px_rgba(0,0,0,1)]"
            >
              Paddle Lead Tape
            </button>
            <button
              type="button"
              onClick={() => loadSampleAudit("Adhesive Desk Cable Channel Spine", "Office Products")}
              className="px-3 py-1 rounded-xl bg-neutral-100 hover:bg-amber-100 text-neutral-900 font-bold border border-neutral-900 transition-colors shadow-[1px_1px_0px_0px_rgba(0,0,0,1)]"
            >
              Desk Cable Raceway
            </button>
          </div>
        </form>

        {errorMessage && (
          <div className="mt-4 p-3.5 rounded-2xl bg-rose-100 border-2 border-neutral-900 text-xs font-bold text-rose-950 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
            {errorMessage}
          </div>
        )}
      </div>

      {/* Audit Teardown Results */}
      {auditResult && (
        <div className="space-y-6 animate-in fade-in duration-200">
          
          {/* Top Score Banner */}
          <div className="bg-neutral-900 text-white rounded-3xl p-6 sm:p-8 border-2 border-neutral-900 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.3)] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <span className="text-[10px] font-black uppercase tracking-widest text-amber-400 bg-neutral-800 px-2.5 py-0.5 rounded-full border border-neutral-700">
                Target Competitor Teardown
              </span>
              <h3 className="text-xl sm:text-2xl font-black">{auditResult.targetProduct}</h3>
              <p className="text-xs text-neutral-300 font-medium">
                Est. Monthly Sales Volume: ~{auditResult.estimatedMonthlySales?.toLocaleString()} units/mo
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setIsEvidenceModalOpen(true)}
                className="px-3 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-black text-xs uppercase tracking-wider border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] flex items-center gap-1.5 transition-all"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>Evidence Ledger</span>
              </button>

              <div className="p-4 bg-amber-400 rounded-2xl border-2 border-neutral-900 text-center shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] text-neutral-950">
                <div className="text-[9px] uppercase font-black tracking-wider">Vulnerability Score</div>
                <div className="text-2xl font-black italic">{auditResult.vulnerabilityScore}/100</div>
              </div>
            </div>
          </div>

          {/* Core Fatal Weaknesses Grid */}
          <div className="bg-white border-2 border-neutral-900 rounded-3xl p-6 sm:p-8 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-4">
            <h4 className="text-xs font-black uppercase tracking-widest text-neutral-900 flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-rose-600" /> Exploitable Competitor Weaknesses
            </h4>

            <div className="grid gap-4">
              {auditResult.weaknesses.map((w, idx) => (
                <div key={idx} className="p-5 rounded-2xl bg-neutral-50 border-2 border-neutral-900 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-rose-700 uppercase tracking-wide bg-rose-100 px-2.5 py-0.5 rounded-full border border-rose-300">
                      Flaw #{idx + 1}: {w.area}
                    </span>
                  </div>

                  <p className="text-xs text-neutral-800 italic bg-white p-3 rounded-xl border border-neutral-300 font-medium leading-relaxed">
                    &ldquo;{w.evidence}&rdquo;
                  </p>

                  <div className="flex items-start gap-2.5 text-xs text-neutral-950 pt-1">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <strong className="text-emerald-800 font-black">Your Exploitation Strategy:</strong> {w.exploitStrategy}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Listing Gaps & Differentiation Blueprint */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            <div className="bg-white border-2 border-neutral-900 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-3">
              <h4 className="text-xs font-black uppercase tracking-widest text-neutral-900 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-500" /> Competitor Listing Asset Gaps
              </h4>
              <ul className="space-y-2 text-xs">
                {auditResult.listingGaps.map((gap, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-neutral-800 font-medium">
                    <span className="w-2 h-2 rounded-full bg-amber-400 border border-neutral-900 shrink-0 mt-1.5" />
                    <span>{gap}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-white border-2 border-neutral-900 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-3">
              <h4 className="text-xs font-black uppercase tracking-widest text-neutral-900 flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-emerald-600" /> Unfair Advantage &amp; Pricing Attack
              </h4>
              <div className="p-4 bg-emerald-100 rounded-2xl border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] space-y-1 text-xs">
                <div className="font-bold text-emerald-950 uppercase tracking-tight text-[10px]">Target Disruptive Retail Price:</div>
                <div className="text-2xl font-black text-emerald-950">${auditResult.targetPriceToDisrupt?.toFixed(2)}</div>
                <div className="text-[11px] text-neutral-700 font-medium">Recommended Bundling: {auditResult.recommendedBundlingOrImprovement}</div>
              </div>

              <div className="space-y-2 pt-1">
                {auditResult.unfairAdvantageAngles.map((angle, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-xs text-neutral-800 font-medium">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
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
