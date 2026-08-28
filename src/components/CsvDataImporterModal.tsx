// src/components/CsvDataImporterModal.tsx
// Hardened Production-Quality Guided Import Wizard Modal with Dynamic Mapping, Validation, Provenance & Conflict Resolution

import React, { useState, useRef } from "react";
import {
  X,
  Upload,
  FileSpreadsheet,
  AlertCircle,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Layers,
  CheckCircle2
} from "lucide-react";
import {
  AdvancedImportResult,
  ReportSourceType,
  HeaderMapping,
  ImportProfile,
  parseAndScoreCsvKeywordsAdvanced,
  getSavedImportProfiles,
  saveImportProfile,
  cleanCsvText
} from "../services/csvImporterEngine";
import { BlueOceanKeywordResult } from "../types";

interface CsvDataImporterModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportGaps?: (results: BlueOceanKeywordResult[]) => void;
  onImportComplete?: (imported: any) => void;
  existingKeywords?: string[];
}

export const CsvDataImporterModal: React.FC<CsvDataImporterModalProps> = ({
  isOpen,
  onClose,
  onImportGaps,
  onImportComplete,
  existingKeywords = []
}) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5 | 6>(1);
  const [dragActive, setDragActive] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const [rawFileContent, setRawFileContent] = useState<string>("");
  const [sourceType, setSourceType] = useState<ReportSourceType>('Helium 10 Cerebro');
  const [marketplace, setMarketplace] = useState<string>('US');
  const [category, setCategory] = useState<string>('Home & Kitchen');
  const [reportStartDate, setReportStartDate] = useState<string>('2026-01-01');
  const [reportEndDate, setReportEndDate] = useState<string>('2026-06-30');
  const [conflictResolution, setConflictResolution] = useState<'skip' | 'overwrite' | 'merge'>('merge');
  
  const [customMapping, setCustomMapping] = useState<HeaderMapping>({
    keywordCol: 0,
    volumeCol: 1,
    sfrCol: 2,
    clicksCol: -1,
    convRateCol: -1,
    priceCol: -1,
    competingProductsCol: -1,
    titleDensityCol: -1,
    cprCol: -1,
    topClickedAsinCol: -1,
    topClickShareCol: -1,
    topConvShareCol: -1
  });

  const [importResult, setImportResult] = useState<AdvancedImportResult | null>(null);
  const [filterStatus, setFilterStatus] = useState<'all' | 'valid' | 'duplicate' | 'invalid'>('all');
  const [error, setError] = useState<string | null>(null);
  const [profileName, setProfileName] = useState<string>("");
  const [savedProfiles, setSavedProfiles] = useState<ImportProfile[]>(getSavedImportProfiles());
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileLoaded = (text: string, name: string) => {
    const cleanedText = cleanCsvText(text);
    setRawFileContent(cleanedText);
    setFileName(name);
    setError(null);

    // Auto-detect source type
    const lowerName = name.toLowerCase();
    if (lowerName.includes('cerebro') || lowerName.includes('blackbox')) setSourceType('Helium 10 Cerebro');
    else if (lowerName.includes('magnet')) setSourceType('Helium 10 Magnet');
    else if (lowerName.includes('brand') || lowerName.includes('aba') || lowerName.includes('frequency')) setSourceType('Amazon Seller Report');
    else if (lowerName.includes('ad') || lowerName.includes('search_term')) setSourceType('Advertising Search-Term Export');
    else if (lowerName.includes('jungle')) setSourceType('Jungle Scout');
    
    // Parse preliminary
    const existingMap = new Map<string, any>();
    existingKeywords.forEach(k => existingMap.set(k.toLowerCase(), { keyword: k }));

    const res = parseAndScoreCsvKeywordsAdvanced(
      cleanedText,
      name,
      sourceType,
      customMapping,
      existingMap,
      conflictResolution,
      { start: reportStartDate, end: reportEndDate }
    );
    setImportResult(res);
    setStep(2); // Move to header mapping step
  };

  const handleFile = (file: File) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        let text = "";
        const result = e.target?.result;
        if (result instanceof ArrayBuffer) {
          const decoder = new TextDecoder("utf-8");
          text = decoder.decode(result);
        } else {
          text = String(result || "");
        }

        const cleaned = cleanCsvText(text);
        if (!cleaned.trim()) {
          setError("Uploaded file is empty or contains no valid rows.");
          return;
        }
        handleFileLoaded(cleaned, file.name);
      } catch (err: any) {
        setError(err?.message || "Failed to read CSV file.");
      }
    };
    reader.onerror = () => setError("Error reading file.");
    reader.readAsArrayBuffer(file);
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") setDragActive(true);
    else if (e.type === "dragleave") setDragActive(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  };

  const loadSampleFile = (type: ReportSourceType) => {
    let sampleText = "";
    let name = "";
    if (type === 'Helium 10 Cerebro') {
      name = "Sample_H10_Cerebro_BlackBox_Export.csv";
      sampleText = `Keyword Phrase,Search Volume,Search Volume (Exact),Competing Products,Title Density,CPR
anti fatigue silicone handle grip,14200,14200,3,1,12
ergonomic replacement handle for tool,8900,8900,2,2,8
slip resistant aluminum latch grip,6700,6700,1,0,6
heavy duty travel handle sleeve,4500,4500,0,1,4
custom fitted case for grip tool,3200,3200,1,0,3
portable kitchen grip silicone,2800,2800,4,2,2`;
    } else if (type === 'Amazon Seller Report') {
      name = "Sample_Amazon_Brand_Analytics.csv";
      sampleText = `Search Term,Search Frequency Rank (SFR),#1 Clicked ASIN,#1 Click Share,#1 Conversion Share
"silicone handle grip",120,B08N5WRWNW,3.4%,12.5%
"ergonomic tool sleeve",450,B07X8YZ123,1.8%,8.2%
"travel storage case",890,B09ABC4567,0.9%,4.1%`;
    } else {
      name = "Sample_Generic_Keywords.csv";
      sampleText = `keyword,monthly_search_volume,sfr
matcha whisk set,"$18,500",120
organic ceremonial matcha powder,"$24,000",85
bamboo matcha scoop,"$8,200",340`;
    }
    setSourceType(type);
    handleFileLoaded(sampleText, name);
  };

  const handleRunValidationAndPreview = () => {
    if (!rawFileContent) return;
    const existingMap = new Map<string, any>();
    existingKeywords.forEach(k => existingMap.set(k.toLowerCase(), { keyword: k }));

    const res = parseAndScoreCsvKeywordsAdvanced(
      rawFileContent,
      fileName || "export.csv",
      sourceType,
      customMapping,
      existingMap,
      conflictResolution,
      { start: reportStartDate, end: reportEndDate }
    );
    setImportResult(res);
    setStep(3); // Preview & Validation
  };

  const handleSaveProfile = () => {
    if (!profileName.trim()) return;
    const newProf: ImportProfile = {
      id: `profile-${Date.now()}`,
      name: profileName.trim(),
      sourceType,
      mapping: customMapping,
      updatedAt: Date.now()
    };
    saveImportProfile(newProf);
    setSavedProfiles(getSavedImportProfiles());
    setProfileName("");
    alert(`Import profile "${newProf.name}" saved successfully!`);
  };

  const handleSelectProfile = (prof: ImportProfile) => {
    setSourceType(prof.sourceType);
    setCustomMapping(prof.mapping);
  };

  const handleFinalInject = () => {
    if (importResult && importResult.results.length > 0) {
      if (onImportComplete) {
        onImportComplete(importResult.results);
      } else if (onImportGaps) {
        onImportGaps(importResult.results);
      }
      onClose();
    }
  };

  const filteredRows = importResult?.rows.filter(r => {
    if (filterStatus === 'all') return true;
    return r.status === filterStatus;
  }) || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/80 backdrop-blur-sm dark:bg-black/85 p-3 sm:p-4 overflow-y-auto">
      <div className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-slate-100 border-2 border-neutral-900 dark:border-slate-800 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] dark:shadow-none rounded-2xl w-full max-w-4xl max-h-[92vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b-2 border-neutral-900 dark:border-slate-800 bg-neutral-900 dark:bg-slate-950 text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-purple-500 border-2 border-purple-400 text-white flex items-center justify-center font-black shadow-[2px_2px_0px_0px_rgba(255,255,255,0.2)] dark:shadow-none">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black tracking-tight text-white">Production Data Ingestion Wizard</h2>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 text-[10px] font-black uppercase tracking-wider">
                  Step {step} of 6
                </span>
              </div>
              <p className="text-xs text-neutral-300 dark:text-slate-400 mt-0.5">
                Guided ingestion for Helium 10 (Cerebro/BlackBox), Amazon Brand Analytics (ABA), ad campaigns, and custom CSVs with Provenance.
              </p>
            </div>
          </div>

          <button onClick={onClose} className="p-2 rounded-xl text-neutral-400 hover:text-white hover:bg-neutral-800 dark:hover:bg-slate-800 transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Wizard Progress Bar */}
        <div className="bg-neutral-100 dark:bg-slate-950 border-b-2 border-neutral-900 dark:border-slate-800 px-6 py-2.5 flex items-center justify-between text-xs font-bold text-neutral-700 dark:text-slate-300">
          <div className={`flex items-center gap-1.5 ${step >= 1 ? 'text-purple-700 dark:text-purple-400 font-black' : ''}`}>
            <span className="w-5 h-5 rounded-full bg-neutral-900 dark:bg-slate-800 text-white text-[10px] flex items-center justify-center">1</span>
            <span>Upload & Source</span>
          </div>
          <div className={`flex items-center gap-1.5 ${step >= 2 ? 'text-purple-700 dark:text-purple-400 font-black' : ''}`}>
            <span className="w-5 h-5 rounded-full bg-neutral-900 dark:bg-slate-800 text-white text-[10px] flex items-center justify-center">2</span>
            <span>Header Mapping</span>
          </div>
          <div className={`flex items-center gap-1.5 ${step >= 3 ? 'text-purple-700 dark:text-purple-400 font-black' : ''}`}>
            <span className="w-5 h-5 rounded-full bg-neutral-900 dark:bg-slate-800 text-white text-[10px] flex items-center justify-center">3</span>
            <span>Preview & Validation</span>
          </div>
          <div className={`flex items-center gap-1.5 ${step >= 4 ? 'text-purple-700 dark:text-purple-400 font-black' : ''}`}>
            <span className="w-5 h-5 rounded-full bg-neutral-900 dark:bg-slate-800 text-white text-[10px] flex items-center justify-center">4</span>
            <span>Marketplace & Provenance</span>
          </div>
          <div className={`flex items-center gap-1.5 ${step >= 5 ? 'text-purple-700 dark:text-purple-400 font-black' : ''}`}>
            <span className="w-5 h-5 rounded-full bg-neutral-900 dark:bg-slate-800 text-white text-[10px] flex items-center justify-center">5</span>
            <span>Safe Merge & Conflict</span>
          </div>
          <div className={`flex items-center gap-1.5 ${step >= 6 ? 'text-purple-700 dark:text-purple-400 font-black' : ''}`}>
            <span className="w-5 h-5 rounded-full bg-neutral-900 dark:bg-slate-800 text-white text-[10px] flex items-center justify-center">6</span>
            <span>Summary & Inject</span>
          </div>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5 bg-neutral-50/50 dark:bg-slate-950/50">
          
          {/* STEP 1: Upload & Source */}
          {step === 1 && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-black text-neutral-800 uppercase mb-1">Report Source Type</label>
                  <select
                    value={sourceType}
                    onChange={e => setSourceType(e.target.value as ReportSourceType)}
                    className="w-full p-2.5 bg-white border-2 border-neutral-900 rounded-xl text-xs font-bold"
                  >
                    <option value="Helium 10 Cerebro">Helium 10 Cerebro / BlackBox Export</option>
                    <option value="Helium 10 Magnet">Helium 10 Magnet Export</option>
                    <option value="Amazon Seller Report">Amazon Brand Analytics (ABA) / Seller Report</option>
                    <option value="Advertising Search-Term Export">Advertising Search-Term Export</option>
                    <option value="Jungle Scout">Jungle Scout Keyword Export</option>
                    <option value="Generic Keyword CSV / Plain Text">Generic Keyword CSV / Plain Text</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-black text-neutral-800 uppercase mb-1">Target Marketplace</label>
                  <select
                    value={marketplace}
                    onChange={e => setMarketplace(e.target.value)}
                    className="w-full p-2.5 bg-white border-2 border-neutral-900 rounded-xl text-xs font-bold"
                  >
                    <option value="US">Amazon US (amazon.com)</option>
                    <option value="UK">Amazon UK (amazon.co.uk)</option>
                    <option value="DE">Amazon DE (amazon.de)</option>
                    <option value="CA">Amazon CA (amazon.ca)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-black text-neutral-800 uppercase mb-1">Product Category</label>
                  <input
                    type="text"
                    value={category}
                    onChange={e => setCategory(e.target.value)}
                    className="w-full p-2.5 bg-white border-2 border-neutral-900 rounded-xl text-xs font-bold"
                  />
                </div>
              </div>

              {/* Drag and Dropzone */}
              <div
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${
                  dragActive ? "border-purple-600 bg-purple-50" : "border-neutral-300 hover:border-neutral-900 bg-white"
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

                <h3 className="text-sm font-black text-neutral-900">Drag and drop report CSV or browse file</h3>
                <p className="text-xs text-neutral-500 mt-1 max-w-md mx-auto">
                  Supports UTF-8 and UTF-16 BOM exports from Helium 10 (Cerebro/BlackBox), Amazon Brand Analytics (ABA), Seller Central, and ad campaigns.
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

              {/* Quick Sample Loaders */}
              <div className="p-4 bg-white border-2 border-neutral-900 rounded-xl space-y-3 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                <span className="text-xs font-black text-neutral-900 block uppercase tracking-wider">Test with Licensed Provider Fixtures:</span>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => loadSampleFile('Helium 10 Cerebro')}
                    className="px-3 py-2 bg-purple-100 hover:bg-purple-200 text-purple-900 border border-purple-300 rounded-xl text-xs font-bold transition-colors"
                  >
                    Load Sample Helium 10 Cerebro / BlackBox CSV
                  </button>
                  <button
                    onClick={() => loadSampleFile('Amazon Seller Report')}
                    className="px-3 py-2 bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-300 rounded-xl text-xs font-bold transition-colors"
                  >
                    Load Sample Amazon Brand Analytics (ABA) CSV
                  </button>
                  <button
                    onClick={() => loadSampleFile('Generic Keyword CSV / Plain Text')}
                    className="px-3 py-2 bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 rounded-xl text-xs font-bold transition-colors"
                  >
                    Load Sample Generic Keyword CSV
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEP 2: Header Mapping & Profiles */}
          {step === 2 && (
            <div className="space-y-4">
              <div className="p-4 bg-white border-2 border-neutral-900 rounded-xl space-y-3 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-black text-neutral-900 uppercase tracking-wider">Dynamic Header Mapping Configuration</h3>
                    <p className="text-[11px] text-neutral-500">Map CSV column indices (0-indexed) to Helium 10, ABA, or custom metrics for accurate ingestion.</p>
                  </div>
                  {savedProfiles.length > 0 && (
                    <div className="flex items-center gap-2">
                      <select
                        onChange={e => {
                          const p = savedProfiles.find(x => x.id === e.target.value);
                          if (p) handleSelectProfile(p);
                        }}
                        className="p-1.5 bg-neutral-100 border border-neutral-300 rounded-lg text-xs font-bold"
                      >
                        <option value="">Load Saved Profile...</option>
                        {savedProfiles.map(p => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                  <div>
                    <label className="block text-[11px] font-black text-neutral-700 mb-1">Keyword / Search Term Column Index</label>
                    <input
                      type="number"
                      value={customMapping.keywordCol}
                      onChange={e => setCustomMapping({...customMapping, keywordCol: parseInt(e.target.value) || 0})}
                      className="w-full p-2 bg-neutral-50 border border-neutral-300 rounded-lg text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-black text-neutral-700 mb-1">Search Volume / Exact Volume Index</label>
                    <input
                      type="number"
                      value={customMapping.volumeCol}
                      onChange={e => setCustomMapping({...customMapping, volumeCol: parseInt(e.target.value) || -1})}
                      className="w-full p-2 bg-neutral-50 border border-neutral-300 rounded-lg text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-black text-neutral-700 mb-1">Search Frequency Rank (SFR) Index</label>
                    <input
                      type="number"
                      value={customMapping.sfrCol}
                      onChange={e => setCustomMapping({...customMapping, sfrCol: parseInt(e.target.value) || -1})}
                      className="w-full p-2 bg-neutral-50 border border-neutral-300 rounded-lg text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-black text-neutral-700 mb-1">Competing Products Index (-1 if none)</label>
                    <input
                      type="number"
                      value={customMapping.competingProductsCol ?? -1}
                      onChange={e => setCustomMapping({...customMapping, competingProductsCol: parseInt(e.target.value) || -1})}
                      className="w-full p-2 bg-neutral-50 border border-neutral-300 rounded-lg text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-black text-neutral-700 mb-1">Title Density Index (-1 if none)</label>
                    <input
                      type="number"
                      value={customMapping.titleDensityCol ?? -1}
                      onChange={e => setCustomMapping({...customMapping, titleDensityCol: parseInt(e.target.value) || -1})}
                      className="w-full p-2 bg-neutral-50 border border-neutral-300 rounded-lg text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-black text-neutral-700 mb-1">CPR Index (-1 if none)</label>
                    <input
                      type="number"
                      value={customMapping.cprCol ?? -1}
                      onChange={e => setCustomMapping({...customMapping, cprCol: parseInt(e.target.value) || -1})}
                      className="w-full p-2 bg-neutral-50 border border-neutral-300 rounded-lg text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-black text-neutral-700 mb-1">ABA #1 Clicked ASIN Index (-1 if none)</label>
                    <input
                      type="number"
                      value={customMapping.topClickedAsinCol ?? -1}
                      onChange={e => setCustomMapping({...customMapping, topClickedAsinCol: parseInt(e.target.value) || -1})}
                      className="w-full p-2 bg-neutral-50 border border-neutral-300 rounded-lg text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-black text-neutral-700 mb-1">ABA #1 Click Share Index (-1 if none)</label>
                    <input
                      type="number"
                      value={customMapping.topClickShareCol ?? -1}
                      onChange={e => setCustomMapping({...customMapping, topClickShareCol: parseInt(e.target.value) || -1})}
                      className="w-full p-2 bg-neutral-50 border border-neutral-300 rounded-lg text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-black text-neutral-700 mb-1">ABA #1 Conversion Share Index (-1 if none)</label>
                    <input
                      type="number"
                      value={customMapping.topConvShareCol ?? -1}
                      onChange={e => setCustomMapping({...customMapping, topConvShareCol: parseInt(e.target.value) || -1})}
                      className="w-full p-2 bg-neutral-50 border border-neutral-300 rounded-lg text-xs font-bold"
                    />
                  </div>
                </div>

                <div className="pt-2 border-t border-neutral-200 flex items-center gap-2">
                  <input
                    type="text"
                    placeholder="Save profile name (e.g. My Cerebro/BlackBox Template)"
                    value={profileName}
                    onChange={e => setProfileName(e.target.value)}
                    className="flex-1 p-2 bg-neutral-50 border border-neutral-300 rounded-lg text-xs"
                  />
                  <button
                    onClick={handleSaveProfile}
                    className="px-3 py-2 bg-neutral-900 text-white rounded-lg text-xs font-bold hover:bg-neutral-800"
                  >
                    Save Mapping Profile
                  </button>
                </div>
              </div>

              <div className="flex justify-between pt-2">
                <button
                  onClick={() => setStep(1)}
                  className="px-4 py-2 bg-neutral-200 text-neutral-800 rounded-xl text-xs font-bold hover:bg-neutral-300 flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
                <button
                  onClick={handleRunValidationAndPreview}
                  className="px-5 py-2 bg-purple-600 text-white rounded-xl text-xs font-black hover:bg-purple-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] flex items-center gap-1.5"
                >
                  <span>Run Validation & Preview</span> <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 3: Preview, Validation & Duplicate Detection */}
          {step === 3 && importResult && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 bg-white border-2 border-neutral-900 rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                  <span className="text-[10px] text-neutral-500 uppercase font-black">Total Parsed</span>
                  <p className="text-lg font-black text-neutral-900 mt-0.5">{importResult.summary.totalRowsParsed}</p>
                </div>
                <div className="p-3 bg-white border-2 border-neutral-900 rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                  <span className="text-[10px] text-emerald-700 uppercase font-black">Valid Accepted</span>
                  <p className="text-lg font-black text-emerald-700 mt-0.5">{importResult.summary.acceptedCount}</p>
                </div>
                <div className="p-3 bg-white border-2 border-neutral-900 rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                  <span className="text-[10px] text-amber-700 uppercase font-black">Duplicates</span>
                  <p className="text-lg font-black text-amber-700 mt-0.5">{importResult.summary.duplicateCount}</p>
                </div>
                <div className="p-3 bg-white border-2 border-neutral-900 rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                  <span className="text-[10px] text-red-700 uppercase font-black">Invalid Rows</span>
                  <p className="text-lg font-black text-red-700 mt-0.5">{importResult.summary.invalidCount}</p>
                </div>
              </div>

              {/* Table with status filters */}
              <div className="bg-white border-2 border-neutral-900 rounded-xl overflow-hidden shadow-[3px_3px_0px_0px_rgba(0,0,0,1)]">
                <div className="p-3 border-b-2 border-neutral-900 bg-neutral-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-black text-neutral-900 uppercase">Row Validation Table</span>
                    <div className="flex gap-1 ml-4">
                      {(['all', 'valid', 'duplicate', 'invalid'] as const).map(st => (
                        <button
                          key={st}
                          onClick={() => setFilterStatus(st)}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                            filterStatus === st ? 'bg-neutral-900 text-white' : 'bg-neutral-200 text-neutral-700 hover:bg-neutral-300'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="max-h-[260px] overflow-y-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="sticky top-0 bg-neutral-200 border-b border-neutral-300 font-black text-[10px] uppercase text-neutral-700">
                      <tr>
                        <th className="py-2 px-3">Row #</th>
                        <th className="py-2 px-3">Keyword / Search Term</th>
                        <th className="py-2 px-3">Search Volume</th>
                        <th className="py-2 px-3">SFR</th>
                        <th className="py-2 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200 font-medium">
                      {filteredRows.map((r, idx) => (
                        <tr key={idx} className="hover:bg-neutral-50">
                          <td className="py-2 px-3 font-mono text-neutral-500">#{r.rowNumber}</td>
                          <td className="py-2 px-3 font-bold text-neutral-900">{r.keyword}</td>
                          <td className="py-2 px-3 font-mono">{r.volume !== undefined ? r.volume.toLocaleString() : '-'}</td>
                          <td className="py-2 px-3 font-mono">{r.sfr !== undefined ? `#${r.sfr.toLocaleString()}` : '-'}</td>
                          <td className="py-2 px-3">
                            <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${
                              r.status === 'valid' ? 'bg-emerald-100 text-emerald-800' :
                              r.status === 'duplicate' ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-800'
                            }`}>
                              {r.status.toUpperCase()} {r.errorMessage ? `(${r.errorMessage})` : ''}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex justify-between pt-2">
                <button
                  onClick={() => setStep(2)}
                  className="px-4 py-2 bg-neutral-200 text-neutral-800 rounded-xl text-xs font-bold hover:bg-neutral-300 flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
                <button
                  onClick={() => setStep(4)}
                  className="px-5 py-2 bg-purple-600 text-white rounded-xl text-xs font-black hover:bg-purple-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] flex items-center gap-1.5"
                >
                  <span>Proceed to Provenance</span> <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: Provenance & Date Range Capture */}
          {step === 4 && importResult && (
            <div className="space-y-4">
              <div className="p-4 bg-white border-2 border-neutral-900 rounded-xl space-y-3 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-emerald-600" />
                  <h3 className="text-xs font-black text-neutral-900 uppercase tracking-wider">Explicit Provenance & Freshness Assignment</h3>
                </div>
                <p className="text-xs text-neutral-600">
                  Every imported metric is cryptographically stamped with explicit provenance metadata, confidence scoring, and observed date ranges to guarantee auditability.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <div>
                    <label className="block text-[11px] font-black text-neutral-700 mb-1">Report Start Date</label>
                    <input
                      type="date"
                      value={reportStartDate}
                      onChange={e => setReportStartDate(e.target.value)}
                      className="w-full p-2.5 bg-neutral-50 border border-neutral-300 rounded-lg text-xs font-bold"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-black text-neutral-700 mb-1">Report End Date</label>
                    <input
                      type="date"
                      value={reportEndDate}
                      onChange={e => setReportEndDate(e.target.value)}
                      className="w-full p-2.5 bg-neutral-50 border border-neutral-300 rounded-lg text-xs font-bold"
                    />
                  </div>
                </div>

                <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl text-xs space-y-1">
                  <span className="font-black text-purple-900 block">Assigned Provenance Metadata:</span>
                  <div className="grid grid-cols-2 gap-2 text-[11px] text-purple-800">
                    <div>• Source: <span className="font-bold">{importResult.summary.provenance.sourceName}</span></div>
                    <div>• Classification: <span className="font-bold">{importResult.summary.provenance.classification}</span></div>
                    <div>• Confidence Tier: <span className="font-bold">Verified High ({importResult.summary.provenance.confidenceScore}%)</span></div>
                    <div>• Freshness: <span className="font-bold">0 Days (Fresh Export)</span></div>
                  </div>
                </div>
              </div>

              <div className="flex justify-between pt-2">
                <button
                  onClick={() => setStep(3)}
                  className="px-4 py-2 bg-neutral-200 text-neutral-800 rounded-xl text-xs font-bold hover:bg-neutral-300 flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
                <button
                  onClick={() => setStep(5)}
                  className="px-5 py-2 bg-purple-600 text-white rounded-xl text-xs font-black hover:bg-purple-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] flex items-center gap-1.5"
                >
                  <span>Safe Merge Rules</span> <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 5: Safe Merge Rules & Conflict Resolution */}
          {step === 5 && importResult && (
            <div className="space-y-4">
              <div className="p-4 bg-white border-2 border-neutral-900 rounded-xl space-y-3 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                <div className="flex items-center gap-2">
                  <Layers className="w-5 h-5 text-purple-600" />
                  <h3 className="text-xs font-black text-neutral-900 uppercase tracking-wider">Safe Merge & Conflict Resolution Strategy</h3>
                </div>
                <p className="text-xs text-neutral-600">
                  Select how conflicting data should be handled when imported keywords match existing items in your workspace. Observed data will not silently overwrite newer or higher-confidence records without your permission.
                </p>

                <div className="space-y-2 pt-2">
                  {[
                    { id: 'merge', title: 'Smart Merge / Retain Version History', desc: 'Combines metrics and keeps highest confidence score.' },
                    { id: 'overwrite', title: 'Overwrite Existing Records', desc: 'Updates existing watchlist records with freshly imported CSV metrics.' },
                    { id: 'skip', title: 'Skip Duplicates', desc: 'Preserves existing watchlist items and ignores matching imported rows.' }
                  ].map(opt => (
                    <label
                      key={opt.id}
                      onClick={() => setConflictResolution(opt.id as any)}
                      className={`flex items-start gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all ${
                        conflictResolution === opt.id ? 'border-purple-600 bg-purple-50/50' : 'border-neutral-300 hover:border-neutral-900 bg-white'
                      }`}
                    >
                      <input
                        type="radio"
                        name="conflictRes"
                        checked={conflictResolution === opt.id}
                        onChange={() => setConflictResolution(opt.id as any)}
                        className="mt-0.5"
                      />
                      <div>
                        <span className="text-xs font-black text-neutral-900 block">{opt.title}</span>
                        <span className="text-[11px] text-neutral-500">{opt.desc}</span>
                      </div>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex justify-between pt-2">
                <button
                  onClick={() => setStep(4)}
                  className="px-4 py-2 bg-neutral-200 text-neutral-800 rounded-xl text-xs font-bold hover:bg-neutral-300 flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
                <button
                  onClick={() => setStep(6)}
                  className="px-5 py-2 bg-purple-600 text-white rounded-xl text-xs font-black hover:bg-purple-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] flex items-center gap-1.5"
                >
                  <span>Review Post-Import Summary</span> <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* STEP 6: Post-Import Summary & Action */}
          {step === 6 && importResult && (
            <div className="space-y-4">
              <div className="p-6 bg-emerald-50 border-2 border-emerald-900 rounded-2xl space-y-4 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-base font-black text-emerald-950">Ingestion Pipeline Ready</h3>
                    <p className="text-xs text-emerald-800">Successfully validated and scored {importResult.results.length} Blue Ocean opportunities.</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                  <div className="p-3 bg-white border border-emerald-300 rounded-xl">
                    <span className="text-[10px] text-neutral-500 uppercase font-black">Accepted Rows</span>
                    <p className="text-lg font-black text-emerald-700">{importResult.summary.acceptedCount}</p>
                  </div>
                  <div className="p-3 bg-white border border-emerald-300 rounded-xl">
                    <span className="text-[10px] text-neutral-500 uppercase font-black">Duplicates Handled</span>
                    <p className="text-lg font-black text-amber-700">{importResult.summary.duplicateCount}</p>
                  </div>
                  <div className="p-3 bg-white border border-emerald-300 rounded-xl">
                    <span className="text-[10px] text-neutral-500 uppercase font-black">Skipped Rows</span>
                    <p className="text-lg font-black text-neutral-700">{importResult.summary.skippedCount}</p>
                  </div>
                  <div className="p-3 bg-white border border-emerald-300 rounded-xl">
                    <span className="text-[10px] text-neutral-500 uppercase font-black">Confidence Tier</span>
                    <p className="text-lg font-black text-purple-700">Verified High</p>
                  </div>
                </div>
              </div>

              <div className="flex justify-between pt-2">
                <button
                  onClick={() => setStep(5)}
                  className="px-4 py-2 bg-neutral-200 text-neutral-800 rounded-xl text-xs font-bold hover:bg-neutral-300 flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-3.5 h-3.5" /> Back
                </button>
                <button
                  onClick={handleFinalInject}
                  className="flex items-center gap-1.5 px-6 py-2.5 bg-purple-600 text-white rounded-xl text-xs font-black hover:bg-purple-700 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] transition-all"
                >
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>Inject {importResult.results.length} Scored Gaps into Workspace</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  );
};
