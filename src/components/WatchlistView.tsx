import React, { useState, useRef } from "react";
import { 
  Bookmark, 
  Download, 
  Trash2, 
  ExternalLink, 
  Sparkles, 
  ArrowRight, 
  DollarSign, 
  BarChart3,
  FileSpreadsheet,
  FileText,
  FileJson,
  Upload,
  ShieldCheck
} from "lucide-react";
import { NicheOpportunity } from "../types";
import { sanitizeDisplayText, formatCurrency, formatNumber, formatPercent, sanitizeCsvCell } from "../utils/sanitizeText";
import { safeJsonParse } from "../services/security/csvSanitizer";

interface WatchlistViewProps {
  savedNiches: NicheOpportunity[];
  onSelectNiche: (niche: NicheOpportunity) => void;
  onRemoveBookmark: (id: string, e: React.MouseEvent) => void;
  onUpdateNotes: (id: string, notes: string) => void;
  openExplorer: () => void;
  onInspectXRay?: (niche: NicheOpportunity) => void;
  onOpenEvidenceLedger?: (niche: NicheOpportunity) => void;
  onImportWorkspace?: (data: { savedNiches: NicheOpportunity[]; nicheNotes: Record<string, string> }) => void;
}

export const WatchlistView: React.FC<WatchlistViewProps> = ({
  savedNiches,
  onSelectNiche,
  onRemoveBookmark,
  onUpdateNotes,
  openExplorer,
  onInspectXRay,
  onOpenEvidenceLedger,
  onImportWorkspace,
}) => {
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [tempNotes, setTempNotes] = useState<string>("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const avgScore = savedNiches.length > 0
    ? Math.round(savedNiches.reduce((acc, n) => acc + n.opportunityScore, 0) / savedNiches.length)
    : 0;

  const totalRevenuePotential = savedNiches.reduce((acc, n) => acc + n.avgMonthlyRevenue, 0);
  const avgMargin = savedNiches.length > 0
    ? (savedNiches.reduce((acc, n) => acc + n.unitEconomics.netProfitMargin, 0) / savedNiches.length).toFixed(1)
    : "0";

  // Export to CSV
  const exportToCSV = () => {
    if (savedNiches.length === 0) return;

    const headers = [
      "Keyword",
      "Marketplace",
      "Category",
      "Est Search Volume",
      "SFR Rank",
      "Relevancy Gap %",
      "Competitor Review Barrier",
      "Landed Net Margin %",
      "Break-Even CPC",
      "Viability Score",
      "Opportunity Type"
    ];

    const rows = savedNiches.map((n) => {
      const mainKeyword = n.topKeywords && n.topKeywords.length > 0 ? n.topKeywords[0].keyword : n.title;
      const reviewBarrier = n.avgReviewsTop10 < 200 ? "Low (<200 revs)" : n.avgReviewsTop10 < 500 ? "Moderate (<500 revs)" : "High (500+ revs)";
      const marginPerUnit = n.unitEconomics.netProfitPerUnit || (n.avgSellingPrice * (n.unitEconomics.netProfitMargin / 100));
      const breakEvenCpc = Number((marginPerUnit * 0.10).toFixed(2));

      return [
        sanitizeCsvCell(mainKeyword),
        sanitizeCsvCell("US"),
        sanitizeCsvCell(n.category),
        n.monthlySearchVolume,
        sanitizeCsvCell("N/A"),
        sanitizeCsvCell(`${n.gapType.includes("Listing") ? 75 : 50}%`),
        sanitizeCsvCell(reviewBarrier),
        sanitizeCsvCell(`${n.unitEconomics.netProfitMargin}%`),
        sanitizeCsvCell(`$${breakEvenCpc.toFixed(2)}`),
        n.opportunityScore,
        sanitizeCsvCell(n.gapType)
      ];
    });

    const csvContent = [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `amazon-gap-finder-watchlist-${new Date().toISOString().slice(0,10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export to Markdown Report
  const exportToMarkdown = () => {
    if (savedNiches.length === 0) return;

    let md = `# Amazon Gap Finder - Saved Product Opportunities Dossier\n`;
    md += `Generated: ${new Date().toLocaleDateString()} | Total Niches: ${savedNiches.length}\n\n`;
    md += `## Portfolio Summary\n`;
    md += `- **Average Opportunity Score:** ${avgScore}/100\n`;
    md += `- **Average Net Profit Margin:** ${avgMargin}%\n`;
    md += `- **Total Monthly Market Revenue:** $${totalRevenuePotential.toLocaleString()}\n\n`;
    md += `***\n\n`;

    savedNiches.forEach((n, idx) => {
      md += `### ${idx + 1}. ${n.title}\n`;
      md += `- **Category:** ${n.category} &rsaquo; ${n.subCategory}\n`;
      md += `- **Opportunity Score:** ${n.opportunityScore}/100 | **Gap Type:** ${n.gapType}\n`;
      md += `- **Selling Price:** $${n.avgSellingPrice.toFixed(2)} | **Net Margin:** ${n.unitEconomics.netProfitMargin}% ($${n.unitEconomics.netProfitPerUnit.toFixed(2)}/unit)\n`;
      md += `- **Monthly Search Volume:** ${n.monthlySearchVolume.toLocaleString()} (+${n.searchTrendPercentage}% YoY)\n`;
      md += `- **Top 10 Avg Reviews:** ${n.avgReviewsTop10} (${n.competitionLevel} competition)\n`;
      md += `- **Target Sourcing Cost (FOB):** ${n.sourcingSpecs.targetFobPrice} (MOQ: ${n.sourcingSpecs.suggestedMoq})\n\n`;
      md += `#### Top 1-Star Review Flaws & Solutions\n`;
      n.reviewFlaws.forEach(f => {
        md += `- **Flaw (${f.percentageOfComplaints}%):** ${f.flaw}\n  - **Fix:** ${f.solutionBlueprint}\n`;
      });
      md += `\n#### Suggested Title\n\`${n.launchStrategy.optimizedTitle}\`\n\n`;
      if (n.notes) {
        md += `#### My Research Notes\n${n.notes}\n\n`;
      }
      md += `---\n\n`;
    });

    const blob = new Blob([md], { type: "text/markdown" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `amazon-niche-dossier-${new Date().toISOString().slice(0,10)}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Export Workspace to JSON
  const exportToJSON = () => {
    if (savedNiches.length === 0) return;
    const exportData = {
      version: "1.0",
      exportDate: new Date().toISOString(),
      savedNiches: savedNiches,
      nicheNotes: savedNiches.reduce((acc, n) => {
        if (n.notes) acc[n.id] = n.notes;
        return acc;
      }, {} as Record<string, string>)
    };
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `amazon-gap-finder-workspace-${new Date().toISOString().slice(0,10)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Import Workspace from JSON
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const parsed = safeJsonParse<any>(content, null);
        if (parsed && Array.isArray(parsed.savedNiches)) {
          if (onImportWorkspace) {
            onImportWorkspace({
              savedNiches: parsed.savedNiches,
              nicheNotes: parsed.nicheNotes || {}
            });
          }
        } else {
          alert("Invalid workspace JSON format. Missing savedNiches array.");
        }
      } catch (err) {
        console.error(err);
        alert("Failed to parse JSON file.");
      }
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    };
    reader.readAsText(file);
  };

  if (savedNiches.length === 0) {
    return (
      <div className="max-w-3xl mx-auto py-12 px-6 text-center bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-4 text-neutral-900 dark:text-slate-100">
        <input 
          type="file" 
          ref={fileInputRef} 
          accept=".json" 
          onChange={handleFileChange} 
          className="hidden" 
        />
        <div className="w-16 h-16 rounded-2xl bg-amber-400 text-neutral-950 mx-auto flex items-center justify-center font-black border-2 border-neutral-900 dark:border-slate-800 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
          <Bookmark className="w-8 h-8" />
        </div>
        <div className="space-y-1.5">
          <h3 className="text-xl font-black text-neutral-900 dark:text-white tracking-tight">Your Watchlist is empty</h3>
          <p className="text-xs sm:text-sm text-neutral-600 dark:text-slate-400 max-w-md mx-auto leading-relaxed font-medium">
            Your Watchlist is empty. Star promising niches from Blue Ocean Finder or Niche Dossiers to monitor them.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            id="empty-watchlist-explore-btn"
            onClick={openExplorer}
            className="px-6 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-black uppercase tracking-tight text-xs border-2 border-neutral-900 dark:border-slate-800 transition-all inline-flex items-center gap-2 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none active:translate-x-0.5 active:translate-y-0.5"
          >
            <Sparkles className="w-4 h-4 text-neutral-950" />
            <span>Explore Sample Gaps</span>
          </button>
          <button
            id="empty-watchlist-import-btn"
            onClick={() => fileInputRef.current?.click()}
            className="px-6 py-3 rounded-2xl bg-white dark:bg-slate-800 hover:bg-neutral-50 dark:hover:bg-slate-700 text-neutral-900 dark:text-slate-100 font-black uppercase tracking-tight text-xs border-2 border-neutral-900 dark:border-slate-700 transition-all inline-flex items-center gap-2 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none active:translate-x-0.5 active:translate-y-0.5"
          >
            <Upload className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>Import Workspace JSON</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <input 
        type="file" 
        ref={fileInputRef} 
        accept=".json" 
        onChange={handleFileChange} 
        className="hidden" 
      />
      
      {/* Portfolio Overview Strip */}
      <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-black text-neutral-900 dark:text-white tracking-tight">
            Saved Niche Portfolio ({savedNiches.length})
          </h2>
          <p className="text-xs sm:text-sm text-neutral-600 dark:text-slate-400 mt-1 font-medium">
            Compare saved high-margin opportunities and export ready-to-source research dossiers.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            id="export-csv-btn"
            onClick={exportToCSV}
            className="px-3.5 py-2.5 rounded-2xl bg-neutral-100 dark:bg-slate-800 hover:bg-neutral-200 dark:hover:bg-slate-700 text-neutral-900 dark:text-slate-100 text-xs font-black uppercase tracking-tight border-2 border-neutral-900 dark:border-slate-700 flex items-center gap-2 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none active:translate-x-0.5 active:translate-y-0.5"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>CSV</span>
          </button>

          <button
            id="export-json-btn"
            onClick={exportToJSON}
            className="px-3.5 py-2.5 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-neutral-900 dark:text-slate-100 text-xs font-black uppercase tracking-tight border-2 border-neutral-900 dark:border-slate-700 flex items-center gap-2 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none active:translate-x-0.5 active:translate-y-0.5"
          >
            <FileJson className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span>Export JSON</span>
          </button>

          <button
            id="import-json-btn"
            onClick={() => fileInputRef.current?.click()}
            className="px-3.5 py-2.5 rounded-2xl bg-white dark:bg-slate-800 hover:bg-neutral-50 dark:hover:bg-slate-700 text-neutral-900 dark:text-slate-100 text-xs font-black uppercase tracking-tight border-2 border-neutral-900 dark:border-slate-700 flex items-center gap-2 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none active:translate-x-0.5 active:translate-y-0.5"
          >
            <Upload className="w-4 h-4 text-neutral-700 dark:text-slate-300" />
            <span>Import JSON</span>
          </button>

          <button
            id="export-markdown-btn"
            onClick={exportToMarkdown}
            className="px-3.5 py-2.5 rounded-2xl bg-neutral-900 dark:bg-slate-800 hover:bg-neutral-800 text-white text-xs font-black uppercase tracking-tight border-2 border-neutral-900 dark:border-slate-700 flex items-center gap-2 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none active:translate-x-0.5 active:translate-y-0.5"
          >
            <FileText className="w-4 h-4 text-amber-400" />
            <span>Dossier (MD)</span>
          </button>
        </div>
      </div>

      {/* Bento Metric Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-amber-100 dark:bg-amber-950/50 border-2 border-neutral-900 dark:border-amber-800 rounded-3xl p-5 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
          <div className="text-[10px] uppercase font-black tracking-widest text-amber-950 dark:text-amber-300">Average Opportunity Score</div>
          <div className="text-3xl font-black italic text-neutral-950 dark:text-white mt-1">{avgScore}/100</div>
          <div className="text-[11px] text-neutral-700 dark:text-slate-400 font-medium mt-0.5">Across {savedNiches.length} saved niches</div>
        </div>

        <div className="bg-emerald-100 dark:bg-emerald-950/50 border-2 border-neutral-900 dark:border-emerald-800 rounded-3xl p-5 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
          <div className="text-[10px] uppercase font-black tracking-widest text-emerald-950 dark:text-emerald-300">Average Net Margin</div>
          <div className="text-3xl font-black italic text-emerald-950 dark:text-white mt-1">{avgMargin}%</div>
          <div className="text-[11px] text-neutral-700 dark:text-slate-400 font-medium mt-0.5">After FBA referral &amp; fulfillment</div>
        </div>

        <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-5 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
          <div className="text-[10px] uppercase font-black tracking-widest text-neutral-600 dark:text-slate-400">Combined Market Volume</div>
          <div className="text-3xl font-black italic text-neutral-950 dark:text-white mt-1">${totalRevenuePotential.toLocaleString()}</div>
          <div className="text-[11px] text-neutral-600 dark:text-slate-400 font-medium mt-0.5">Monthly revenue pool</div>
        </div>
      </div>

      {/* List of Saved Niches */}
      <div className="space-y-4">
        {savedNiches.map((niche) => (
          <div
            key={niche.id}
            className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none hover:shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] dark:hover:shadow-none transition-all flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-neutral-900 dark:text-slate-100"
          >
            <div className="flex-1 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-black text-neutral-700 dark:text-slate-300 uppercase tracking-widest">
                  {niche.category}
                </span>
                <span className="text-neutral-400">•</span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-400 text-neutral-950 border border-neutral-900 dark:border-slate-700">
                  {niche.gapType}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-950 border border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800">
                  {niche.unitEconomics.netProfitMargin}% Margin (${niche.unitEconomics.netProfitPerUnit.toFixed(2)}/u)
                </span>
              </div>

              <h3 
                onClick={() => onSelectNiche(niche)}
                className="text-lg font-black text-neutral-900 dark:text-white hover:text-amber-600 dark:hover:text-amber-400 cursor-pointer transition-colors line-clamp-2"
              >
                {sanitizeDisplayText(niche.title)}
              </h3>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-neutral-700 dark:text-slate-300 pt-1">
                <div>Retail: <strong className="text-neutral-900 dark:text-white font-black">{formatCurrency(niche.avgSellingPrice)}</strong></div>
                <div>Search: <strong className="text-neutral-900 dark:text-white font-black">{formatNumber(niche.monthlySearchVolume)}/mo</strong></div>
                <div>Top 10 Reviews: <strong className="text-neutral-900 dark:text-white font-black">{niche.avgReviewsTop10 ?? "N/A"}</strong></div>
                <div>Sourcing MOQ: <strong className="text-neutral-900 dark:text-white font-black">{niche.sourcingSpecs?.suggestedMoq ?? "N/A"} u</strong></div>
              </div>

              {/* Research Notes Field */}
              <div className="pt-2">
                {editingNotesId === niche.id ? (
                  <div className="space-y-2">
                    <textarea
                      value={tempNotes}
                      onChange={(e) => setTempNotes(e.target.value)}
                      placeholder="Add private sourcing notes, supplier contacts, sample feedback..."
                      className="w-full p-3 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl text-neutral-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-900 focus:ring-0 outline-none font-bold"
                      rows={2}
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={() => {
                          onUpdateNotes(niche.id, tempNotes);
                          setEditingNotesId(null);
                        }}
                        className="px-3.5 py-1.5 rounded-xl bg-neutral-900 dark:bg-slate-800 hover:bg-neutral-800 text-white text-xs font-black uppercase tracking-wide border-2 border-neutral-900 dark:border-slate-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
                      >
                        Save Note
                      </button>
                      <button
                        onClick={() => setEditingNotesId(null)}
                        className="px-3.5 py-1.5 rounded-xl bg-neutral-100 dark:bg-slate-800 hover:bg-neutral-200 dark:hover:bg-slate-700 text-neutral-900 dark:text-slate-100 text-xs font-bold border border-neutral-300 dark:border-slate-700"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div 
                    onClick={() => {
                      setEditingNotesId(niche.id);
                      setTempNotes(niche.notes || "");
                    }}
                    className="text-xs text-neutral-800 dark:text-slate-200 hover:text-neutral-950 dark:hover:text-white cursor-pointer italic bg-neutral-100 dark:bg-slate-800 hover:bg-amber-50 dark:hover:bg-amber-950/40 p-2.5 rounded-xl border border-neutral-300 dark:border-slate-700 font-medium"
                  >
                    {niche.notes ? `📝 Note: ${sanitizeDisplayText(niche.notes)}` : "+ Click to add private supplier or sample research note..."}
                  </div>
                )}
              </div>
            </div>

            {/* Side Actions */}
            <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
              {onOpenEvidenceLedger && (
                <button
                  onClick={() => onOpenEvidenceLedger(niche)}
                  title="Inspect Evidence Ledger & Provenance Audit"
                  className="px-3 py-2.5 rounded-2xl bg-amber-200 dark:bg-amber-950/60 hover:bg-amber-300 text-amber-950 dark:text-amber-300 text-xs font-black uppercase tracking-tight border-2 border-neutral-900 dark:border-slate-700 flex items-center gap-1.5 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none active:translate-x-0.5 active:translate-y-0.5"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>Evidence</span>
                </button>
              )}

              <button
                onClick={() => onSelectNiche(niche)}
                className="px-4 py-2.5 rounded-2xl bg-amber-400 hover:bg-amber-300 text-neutral-950 text-xs font-black uppercase tracking-tight border-2 border-neutral-900 dark:border-slate-700 flex items-center gap-1.5 transition-all shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none active:translate-x-0.5 active:translate-y-0.5"
              >
                <span>Full Dossier</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>

              <button
                onClick={(e) => onRemoveBookmark(niche.id, e)}
                title="Remove from watchlist"
                className="p-2.5 rounded-2xl border-2 border-neutral-900 dark:border-slate-700 text-neutral-700 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

    </div>
  );
};
