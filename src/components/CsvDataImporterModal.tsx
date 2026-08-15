import React, { useState, useRef } from "react";
import {
  X,
  Upload,
  FileSpreadsheet,
  Check,
  AlertCircle,
  Sparkles,
  ArrowRight,
  TrendingUp,
  Search,
  Filter,
  FileText
} from "lucide-react";
import {
  ImportedCsvSummary,
  parseAndScoreCsvKeywords
} from "../services/csvImporterEngine";
import { BlueOceanKeywordResult } from "../types";

interface CsvDataImporterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportGaps: (results: BlueOceanKeywordResult[]) => void;
}

export const CsvDataImporterModal: React.FC<CsvDataImporterModalProps> = ({
  isOpen,
  onClose,
  onImportGaps
}) => {
  const [dragActive, setDragActive] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [summary, setSummary] = useState<ImportedCsvSummary | null>(null);
  const [results, setResults] = useState<BlueOceanKeywordResult[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFile = (file: File) => {
    if (!file) return;
    setError(null);
    setIsLoading(true);
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const text = String(e.target?.result || "");
        const parsed = parseAndScoreCsvKeywords(text, file.name);
        if (parsed.results.length === 0) {
          setError("No valid keyword rows found in CSV. Please verify file columns.");
          setIsLoading(false);
          return;
        }
        setSummary(parsed.summary);
        setResults(parsed.results);
        setIsLoading(false);
      } catch (err: any) {
        setError(err?.message || "Failed to parse CSV file.");
        setIsLoading(false);
      }
    };
    reader.onerror = () => {
      setError("Error reading file.");
      setIsLoading(false);
    };
    reader.readAsText(file);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const loadSampleHelium10Csv = () => {
    const sampleH10 = `Keyword Phrase,Search Volume,Cerebro IQ Score,CPR,Title Density
anti fatigue silicone handle grip,14200,820,12,3
ergonomic replacement handle for tool,8900,640,8,2
slip resistant aluminum latch grip,6700,550,6,1
heavy duty travel handle sleeve,4500,410,4,0
custom fitted case for grip tool,3200,380,3,1
portable kitchen grip silicone,2800,290,2,4`;
    const parsed = parseAndScoreCsvKeywords(sampleH10, "Helium10_Cerebro_Export.csv");
    setFileName("Helium10_Cerebro_Export.csv");
    setSummary(parsed.summary);
    setResults(parsed.results);
  };

  const handleInjectIntoApp = () => {
    if (results.length > 0) {
      onImportGaps(results);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white border-2 border-neutral-900 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b-2 border-neutral-900 bg-neutral-900 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500 border-2 border-purple-400 text-white flex items-center justify-center font-black shadow-[2px_2px_0px_0px_rgba(255,255,255,0.2)]">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black tracking-tight text-white">Helium 10 & Brand Analytics CSV Importer</h2>
                <span className="px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-400/40 text-[10px] font-black uppercase tracking-wider">
                  Universal Parser
                </span>
              </div>
              <p className="text-xs text-neutral-300 mt-0.5">
                Drop exported CSVs from Helium 10 Cerebro/Magnet, Amazon Brand Analytics (ABA), or Jungle Scout to instantly evaluate Blue Ocean Viability.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-neutral-400 hover:text-white hover:bg-neutral-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-neutral-50/50">
          
          {/* Dropzone */}
          {!summary ? (
            <div className="space-y-4">
              <div
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${
                  dragActive 
                    ? "border-purple-600 bg-purple-50" 
                    : "border-neutral-300 hover:border-neutral-900 bg-white"
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,.txt,.tsv"
                  className="hidden"
                  onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])}
                />

                <div className="w-14 h-14 mx-auto rounded-2xl bg-purple-100 border-2 border-purple-300 text-purple-700 flex items-center justify-center mb-3">
                  <Upload className="w-6 h-6" />
                </div>

                <h3 className="text-sm font-black text-neutral-900">Drag and drop your Helium 10 / ABA CSV here</h3>
                <p className="text-xs text-neutral-500 mt-1 max-w-md mx-auto">
                  Supports Helium 10 Cerebro reverse ASIN files, Magnet exports, Amazon Brand Analytics SFR reports, or simple txt keyword lists.
                </p>

                <button
                  type="button"
                  className="mt-4 px-4 py-2 bg-neutral-900 text-white rounded-xl text-xs font-black hover:bg-neutral-800 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]"
                >
                  Browse Computer
                </button>
              </div>

              {error && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                  <span>{error}</span>
                </div>
              )}

              {/* Sample Loader */}
              <div className="p-4 bg-white border-2 border-neutral-900 rounded-xl flex items-center justify-between shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                <div>
                  <span className="text-xs font-black text-neutral-900 block">No export file on hand?</span>
                  <span className="text-[11px] text-neutral-500">Test the parser with a live Helium 10 Cerebro sample dataset.</span>
                </div>
                <button
                  onClick={loadSampleHelium10Csv}
                  className="px-3.5 py-2 bg-purple-100 hover:bg-purple-200 text-purple-900 border border-purple-300 rounded-xl text-xs font-bold transition-colors"
                >
                  Load Sample H10 CSV
                </button>
              </div>
            </div>
          ) : (
            /* Results Summary & Table */
            <div className="space-y-4">
              
              {/* Summary Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 bg-white border-2 border-neutral-900 rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                  <span className="text-[10px] text-neutral-500 uppercase font-black">Source File</span>
                  <p className="text-xs font-black text-neutral-900 mt-1 truncate">{summary.sourceType}</p>
                  <span className="text-[10px] text-neutral-400 truncate block">{summary.fileName}</span>
                </div>

                <div className="p-3 bg-white border-2 border-neutral-900 rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                  <span className="text-[10px] text-neutral-500 uppercase font-black">Keywords Parsed</span>
                  <p className="text-lg font-black text-neutral-900 mt-0.5">{summary.validKeywordsCount.toLocaleString()}</p>
                  <span className="text-[10px] text-neutral-500">Deduplicated</span>
                </div>

                <div className="p-3 bg-white border-2 border-neutral-900 rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                  <span className="text-[10px] text-neutral-500 uppercase font-black">Gaps Discovered</span>
                  <p className="text-lg font-black text-emerald-700 mt-0.5">{summary.gapsFoundCount}</p>
                  <span className="text-[10px] text-emerald-600 font-bold">≥70% Title Omission</span>
                </div>

                <div className="p-3 bg-white border-2 border-neutral-900 rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                  <span className="text-[10px] text-neutral-500 uppercase font-black">Top Viability Score</span>
                  <p className="text-lg font-black text-purple-700 mt-0.5">{summary.highestViabilityScore} / 100</p>
                  <span className="text-[10px] text-neutral-500">Algorithmic Rank</span>
                </div>
              </div>

              {/* Parsed Keywords Table */}
              <div className="bg-white border-2 border-neutral-900 rounded-xl overflow-hidden shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">
                <div className="p-3 border-b-2 border-neutral-900 bg-neutral-100 flex items-center justify-between">
                  <span className="text-xs font-black text-neutral-900 uppercase tracking-wider">
                    Parsed & Scored Blue Ocean Keywords ({results.length})
                  </span>
                  <button
                    onClick={() => { setSummary(null); setResults([]); setFileName(null); }}
                    className="text-[11px] font-bold text-neutral-600 hover:text-neutral-900"
                  >
                    Upload Different File
                  </button>
                </div>

                <div className="max-h-[300px] overflow-y-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="sticky top-0 bg-neutral-200 border-b border-neutral-300 font-black text-[10px] uppercase text-neutral-700">
                      <tr>
                        <th className="py-2 px-3">Keyword Phrase</th>
                        <th className="py-2 px-3">Monthly Searches</th>
                        <th className="py-2 px-3">Title Gap %</th>
                        <th className="py-2 px-3">Viability Score</th>
                        <th className="py-2 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200 font-medium">
                      {results.map((r, idx) => (
                        <tr key={idx} className="hover:bg-neutral-50">
                          <td className="py-2.5 px-3 font-bold text-neutral-900">{r.keyword}</td>
                          <td className="py-2.5 px-3 font-mono">{r.estimatedMonthlySearches.toLocaleString()}</td>
                          <td className="py-2.5 px-3 font-mono font-bold text-purple-700">{r.notInTitlePercent}%</td>
                          <td className="py-2.5 px-3">
                            <span className="px-2 py-0.5 rounded-md bg-neutral-900 text-amber-400 font-mono font-bold text-[11px]">
                              {r.viabilityScore}
                            </span>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                              r.notInTitlePercent >= 70 ? 'bg-emerald-100 text-emerald-800' : 'bg-neutral-100 text-neutral-700'
                            }`}>
                              {r.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-4 border-t-2 border-neutral-900 bg-white flex items-center justify-between">
          <span className="text-xs text-neutral-500">
            {summary ? `Ready to import ${results.length} evaluated keywords` : "Supports UTF-8 CSV exports"}
          </span>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-neutral-700 hover:text-neutral-900 hover:bg-neutral-100 rounded-xl transition-colors"
            >
              Cancel
            </button>
            {summary && (
              <button
                onClick={handleInjectIntoApp}
                className="flex items-center gap-1.5 px-4 py-2 bg-purple-600 text-white rounded-xl text-xs font-black hover:bg-purple-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>Inject {results.length} Gaps into Explorer</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

      </div>
    </div>
  );
};
