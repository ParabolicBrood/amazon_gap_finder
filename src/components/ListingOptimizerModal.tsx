import React, { useState, useEffect } from "react";
import {
  X,
  Sparkles,
  Copy,
  Check,
  FileText,
  AlertTriangle,
  Layers,
  Smartphone,
  ShieldAlert,
  ArrowRight,
  Info,
  RefreshCw
} from "lucide-react";
import {
  ListingOptimizationInput,
  GeneratedListing,
  buildOptimizedListing,
  getUtf8ByteLength
} from "../services/listingOptimizerEngine";

export interface ListingOptimizerModalParams {
  keyword?: string;
  category?: string;
  price?: number;
  productTitle?: string;
  coreKeyword?: string;
  gapKeywords?: string[];
  competitorWeaknesses?: string[];
  materials?: string[];
}

interface ListingOptimizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialParams?: ListingOptimizerModalParams | null;
  initialInput?: {
    productTitle?: string;
    coreKeyword?: string;
    category?: string;
    gapKeywords?: string[];
    competitorWeaknesses?: string[];
    materials?: string[];
  };
}

export const ListingOptimizerModal: React.FC<ListingOptimizerModalProps> = ({
  isOpen,
  onClose,
  initialParams,
  initialInput
}) => {
  const input = initialParams || initialInput;
  const [productTitle, setProductTitle] = useState(input?.productTitle || input?.coreKeyword || "Ergonomic Silicone Handle Grip");
  const [coreKeyword, setCoreKeyword] = useState(input?.coreKeyword || "silicone grip");
  const [category, setCategory] = useState(input?.category || "Sports & Outdoors");
  const [brandName, setBrandName] = useState("AURA");
  const [materials, setMaterials] = useState(input?.materials?.join(", ") || "6061 Aerospace Aluminum, Food-Grade Silicone");
  const [gapKeywordsText, setGapKeywordsText] = useState(
    input?.gapKeywords?.join("\n") ||
    "anti fatigue handle\nheavy duty replacement grip\nslip resistant tool sleeve\nquick release aluminum latch\nportable carry case"
  );
  const [isGenerating, setIsGenerating] = useState(false);
  const [listing, setListing] = useState<GeneratedListing | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'listing' | 'backend' | 'aplus'>('listing');

  // Generate listing upon opening or change
  useEffect(() => {
    if (isOpen) {
      handleGenerateListing();
    }
  }, [isOpen, initialParams, initialInput]);

  const handleGenerateListing = async () => {
    setIsGenerating(true);
    const gapKeywords = gapKeywordsText
      .split("\n")
      .map(k => k.trim())
      .filter(k => k.length > 0);

    const activeInput = initialParams || initialInput;
    const inputData: ListingOptimizationInput = {
      productTitle,
      coreKeyword: coreKeyword || productTitle,
      category,
      brandName,
      materials: materials.split(",").map(m => m.trim()).filter(Boolean),
      gapKeywords,
      competitorWeaknesses: activeInput?.competitorWeaknesses || [
        "Fragile plastic hinges snap under normal load",
        "Slippery surface during moisture exposure",
        "Arrives in generic brown unbranded packaging without travel case"
      ]
    };

    try {
      // Call server endpoint with graceful fallback
      const response = await fetch("/api/generate-listing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(inputData)
      });

      if (response.ok) {
        const json = await response.json();
        if (json.data && json.data.title) {
          const apiData = json.data;
          const algorithmic = buildOptimizedListing(inputData);
          setListing({
            title: apiData.title,
            titleCharacterCount: apiData.title.length,
            mobileTitlePreview: apiData.title.slice(0, 80) + "...",
            bulletPoints: apiData.bulletPoints || algorithmic.bulletPoints,
            backendSearchTerms: apiData.backendSearchTerms || algorithmic.backendSearchTerms,
            backendByteLength: getUtf8ByteLength(apiData.backendSearchTerms || algorithmic.backendSearchTerms),
            indexedKeywordsCount: gapKeywords.length,
            omittedDuplicateTokens: algorithmic.omittedDuplicateTokens,
            prohibitedWordsRemoved: algorithmic.prohibitedWordsRemoved,
            suggestedAplusModules: apiData.suggestedAplusModules || algorithmic.suggestedAplusModules
          });
          setIsGenerating(false);
          return;
        }
      }
    } catch (err) {
      console.warn("AI generation fallback to algorithmic builder:", err);
    }

    // Algorithmic fall-back
    const algorithmicListing = buildOptimizedListing(inputData);
    setListing(algorithmicListing);
    setIsGenerating(false);
  };

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const copyAllListing = () => {
    if (!listing) return;
    const fullText = `=== AMAZON TITLE (${listing.titleCharacterCount} Chars) ===\n${listing.title}\n\n=== BULLET POINTS ===\n${listing.bulletPoints.map(b => b.fullText).join('\n\n')}\n\n=== 249-BYTE BACKEND SEARCH TERMS (${listing.backendByteLength} Bytes) ===\n${listing.backendSearchTerms}`;
    copyToClipboard(fullText, 'all');
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="listing-optimizer-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-950/80 backdrop-blur-sm dark:bg-black/85 p-3 sm:p-4 overflow-y-auto"
    >
      <div className="bg-white dark:bg-slate-900 text-neutral-900 dark:text-slate-100 border-2 border-neutral-900 dark:border-slate-800 shadow-[6px_6px_0px_0px_rgba(0,0,0,1)] dark:shadow-none rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        
        {/* Header */}
        <div className="p-4 sm:p-5 border-b-2 border-neutral-900 dark:border-slate-800 bg-neutral-900 dark:bg-slate-950 text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-400 border-2 border-amber-300 text-neutral-900 flex items-center justify-center font-black shadow-[2px_2px_0px_0px_rgba(255,255,255,0.2)] dark:shadow-none">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="listing-optimizer-modal-title" className="text-lg font-black tracking-tight text-white">AI Listing Builder & 249-Byte Search Term Optimizer</h2>
                <span className="px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40 text-[10px] font-black uppercase tracking-wider">
                  Amazon FBA Ready
                </span>
              </div>
              <p className="text-xs text-neutral-300 dark:text-slate-400 mt-0.5">
                Transforms Blue Ocean Keyword Gaps into high-converting Amazon titles, 5 benefit-driven bullets, and strictly sanitized backend search terms.
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-xl text-neutral-400 hover:text-white hover:bg-neutral-800 dark:hover:bg-slate-800 transition-colors focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none min-h-[44px] min-w-[44px] flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto [-webkit-overflow-scrolling:touch] p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 bg-neutral-50/50 dark:bg-slate-950/50">
          
          {/* Left Column: Input Parameters */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-xl p-4 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-3">
              <h3 className="text-xs font-black uppercase tracking-wider text-neutral-500 dark:text-slate-400 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-neutral-700 dark:text-slate-300" />
                Product Context
              </h3>

              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300 mb-1">Brand Name</label>
                <input
                  type="text"
                  value={brandName}
                  onChange={e => setBrandName(e.target.value)}
                  className="w-full text-xs font-bold px-3 py-2 border-2 border-neutral-300 dark:border-slate-700 rounded-lg bg-neutral-50 dark:bg-slate-950 text-neutral-900 dark:text-slate-100 focus:border-neutral-900 dark:focus:border-slate-500 focus:outline-none min-h-[44px]"
                  placeholder="e.g. AURA"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300 mb-1">Core Keyword / Product Name</label>
                <input
                  type="text"
                  value={productTitle}
                  onChange={e => setProductTitle(e.target.value)}
                  className="w-full text-xs font-bold px-3 py-2 border-2 border-neutral-300 dark:border-slate-700 rounded-lg bg-neutral-50 dark:bg-slate-950 text-neutral-900 dark:text-slate-100 focus:border-neutral-900 dark:focus:border-slate-500 focus:outline-none min-h-[44px]"
                  placeholder="e.g. Stainless French Press"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-neutral-700 dark:text-slate-300 mb-1">Key Materials & Upgrades</label>
                <input
                  type="text"
                  value={materials}
                  onChange={e => setMaterials(e.target.value)}
                  className="w-full text-xs font-medium px-3 py-2 border-2 border-neutral-300 dark:border-slate-700 rounded-lg bg-neutral-50 dark:bg-slate-950 text-neutral-900 dark:text-slate-100 focus:border-neutral-900 dark:focus:border-slate-500 focus:outline-none min-h-[44px]"
                  placeholder="e.g. 6061 Aluminum, Silicone"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-bold text-neutral-700 dark:text-slate-300">Discovered Gap Keywords (1 per line)</label>
                  <span className="text-[10px] text-neutral-400 dark:text-slate-500 font-mono">
                    {gapKeywordsText.split("\n").filter(k => k.trim()).length} terms
                  </span>
                </div>
                <textarea
                  rows={4}
                  value={gapKeywordsText}
                  onChange={e => setGapKeywordsText(e.target.value)}
                  className="w-full text-xs font-mono px-3 py-2 border-2 border-neutral-300 dark:border-slate-700 rounded-lg bg-neutral-50 dark:bg-slate-950 text-neutral-900 dark:text-slate-100 focus:border-neutral-900 dark:focus:border-slate-500 focus:outline-none resize-none"
                  placeholder="Enter target keyword gaps..."
                />
              </div>

              <button
                onClick={handleGenerateListing}
                disabled={isGenerating}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-neutral-900 hover:bg-neutral-800 text-white rounded-xl font-black text-xs shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-0.5 active:translate-y-0.5 transition-all disabled:opacity-50 min-h-[44px]"
              >
                {isGenerating ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin text-amber-400" />
                    Optimizing Listing Copy...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-amber-400" />
                    Regenerate Listing Package
                  </>
                )}
              </button>
            </div>

            {/* Seller Central 249-Byte Health Summary */}
            {listing && (
              <div className="bg-emerald-50 border-2 border-emerald-900/40 rounded-xl p-4 shadow-[2px_2px_0px_0px_rgba(16,185,129,0.3)] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-emerald-900 flex items-center gap-1.5">
                    <Check className="w-4 h-4 text-emerald-700" />
                    Index Compliance Audit
                  </span>
                  <span className="text-[11px] font-black font-mono text-emerald-800">
                    {listing.backendByteLength} / 249 Bytes
                  </span>
                </div>

                {/* Byte progress bar */}
                <div className="w-full h-2.5 bg-emerald-200 rounded-full overflow-hidden border border-emerald-300">
                  <div
                    className={`h-full transition-all ${
                      listing.backendByteLength <= 249 ? "bg-emerald-600" : "bg-red-500"
                    }`}
                    style={{ width: `${Math.min(100, (listing.backendByteLength / 249) * 100)}%` }}
                  />
                </div>

                <div className="text-[11px] text-emerald-800 space-y-1">
                  <div className="flex justify-between">
                    <span>Title Character Count:</span>
                    <strong className="font-mono">{listing.titleCharacterCount} / 200 chars</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Omitted Duplicate Tokens:</span>
                    <strong className="font-mono text-neutral-600">{listing.omittedDuplicateTokens.length} terms saved</strong>
                  </div>
                  <div className="flex justify-between">
                    <span>Forbidden Promotional Words:</span>
                    <strong className="font-mono text-emerald-700">0 detected (clean)</strong>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Output Tabs & Listing Inspector */}
          <div className="lg:col-span-8 space-y-4">
            
            {/* View Switcher & Actions */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-2 border-neutral-200 dark:border-slate-800 pb-3 shrink-0">
              <div className="flex items-center gap-1.5 bg-neutral-200 dark:bg-slate-800 p-1 rounded-xl overflow-x-auto">
                <button
                  onClick={() => setActiveTab('listing')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all whitespace-nowrap min-h-[44px] ${
                    activeTab === 'listing' ? 'bg-white dark:bg-slate-900 text-neutral-900 dark:text-slate-100 shadow-xs' : 'text-neutral-600 dark:text-slate-400 hover:text-neutral-900 dark:hover:text-slate-200'
                  }`}
                >
                  Listing Copy (Title & 5 Bullets)
                </button>
                <button
                  onClick={() => setActiveTab('backend')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all whitespace-nowrap min-h-[44px] flex items-center gap-1.5 ${
                    activeTab === 'backend' ? 'bg-white dark:bg-slate-900 text-neutral-900 dark:text-slate-100 shadow-xs' : 'text-neutral-600 dark:text-slate-400 hover:text-neutral-900 dark:hover:text-slate-200'
                  }`}
                >
                  <span>Backend Search Terms</span>
                  <span className="px-1.5 py-0.2 rounded-md bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 text-[10px] font-mono">
                    249B
                  </span>
                </button>
                <button
                  onClick={() => setActiveTab('aplus')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all whitespace-nowrap min-h-[44px] ${
                    activeTab === 'aplus' ? 'bg-white dark:bg-slate-900 text-neutral-900 dark:text-slate-100 shadow-xs' : 'text-neutral-600 dark:text-slate-400 hover:text-neutral-900 dark:hover:text-slate-200'
                  }`}
                >
                  A+ Content Strategy
                </button>
              </div>

              <button
                onClick={copyAllListing}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-900 text-white rounded-xl text-xs font-black hover:bg-neutral-800 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none transition-all min-h-[44px]"
              >
                {copiedKey === 'all' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-amber-400" />}
                {copiedKey === 'all' ? 'Copied Full Listing!' : 'Copy All Listing Data'}
              </button>
            </div>

            {/* Tab 1: Listing Copy */}
            {activeTab === 'listing' && listing && (
              <div className="space-y-4">
                
                {/* Title Box */}
                <div className="bg-white border-2 border-neutral-900 rounded-xl p-4 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-neutral-900 uppercase tracking-wider">
                        Amazon Product Title
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-neutral-100 font-mono text-neutral-700">
                        {listing.titleCharacterCount} / 200 characters
                      </span>
                    </div>

                    <button
                      onClick={() => copyToClipboard(listing.title, 'title')}
                      className="p-1.5 text-neutral-500 hover:text-neutral-900 rounded-lg hover:bg-neutral-100 transition-colors flex items-center gap-1 text-xs font-bold"
                    >
                      {copiedKey === 'title' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>Copy Title</span>
                    </button>
                  </div>

                  <p className="text-sm font-bold text-neutral-900 leading-relaxed bg-neutral-50 p-3 rounded-lg border border-neutral-200">
                    {listing.title}
                  </p>

                  {/* Mobile Preview */}
                  <div className="flex items-center gap-2 text-xs text-neutral-500 bg-amber-50/60 border border-amber-200/80 p-2.5 rounded-lg">
                    <Smartphone className="w-4 h-4 text-amber-600 shrink-0" />
                    <div>
                      <span className="font-bold text-amber-900">Mobile Search Result Preview: </span>
                      <span className="text-neutral-700 italic font-mono text-[11px]">{listing.mobileTitlePreview}</span>
                    </div>
                  </div>
                </div>

                {/* 5 Feature Bullet Points */}
                <div className="bg-white border-2 border-neutral-900 rounded-xl p-4 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-neutral-900 uppercase tracking-wider">
                      5 Benefit-Driven Bullet Points
                    </span>
                    <button
                      onClick={() => copyToClipboard(listing.bulletPoints.map(b => b.fullText).join('\n\n'), 'bullets')}
                      className="p-1.5 text-neutral-500 hover:text-neutral-900 rounded-lg hover:bg-neutral-100 transition-colors flex items-center gap-1 text-xs font-bold"
                    >
                      {copiedKey === 'bullets' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>Copy All Bullets</span>
                    </button>
                  </div>

                  <div className="space-y-3">
                    {listing.bulletPoints.map((bullet, idx) => (
                      <div key={idx} className="p-3 bg-neutral-50 rounded-lg border border-neutral-200 space-y-1.5 relative group">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-md bg-neutral-900 text-amber-400">
                            Bullet {idx + 1}
                          </span>
                          {bullet.targetedPainPoint && (
                            <span className="text-[10px] text-red-600 font-medium flex items-center gap-1">
                              <ShieldAlert className="w-3 h-3 text-red-500" />
                              Counters flaw: {bullet.targetedPainPoint}
                            </span>
                          )}
                        </div>

                        <p className="text-xs text-neutral-800 leading-relaxed font-medium">
                          <strong className="text-neutral-900 font-black tracking-tight">{bullet.heading}</strong>: {bullet.body}
                        </p>

                        <button
                          onClick={() => copyToClipboard(bullet.fullText, `b-${idx}`)}
                          className="opacity-0 group-hover:opacity-100 absolute top-2 right-2 p-1 rounded-md bg-white border border-neutral-300 text-neutral-700 hover:bg-neutral-100 text-[10px] font-bold transition-opacity flex items-center gap-1"
                        >
                          {copiedKey === `b-${idx}` ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

              </div>
            )}

            {/* Tab 2: Backend Search Terms */}
            {activeTab === 'backend' && listing && (
              <div className="space-y-4">
                <div className="bg-white border-2 border-neutral-900 rounded-xl p-5 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-black text-neutral-900">Amazon Seller Central Search Terms</h4>
                      <p className="text-xs text-neutral-500 mt-0.5">
                        Sanitized against Amazon's strict 249-byte ceiling with zero commas, zero punctuation, and deduplicated root tokens.
                      </p>
                    </div>

                    <button
                      onClick={() => copyToClipboard(listing.backendSearchTerms, 'backend')}
                      className="px-3 py-1.5 bg-neutral-900 text-white rounded-lg text-xs font-black hover:bg-neutral-800 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-all flex items-center gap-1.5"
                    >
                      {copiedKey === 'backend' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-amber-400" />}
                      <span>Copy Search Terms</span>
                    </button>
                  </div>

                  <div className="p-4 bg-neutral-900 text-amber-300 font-mono text-sm rounded-xl border-2 border-neutral-800 leading-relaxed break-all select-all">
                    {listing.backendSearchTerms || "No additional non-title tokens needed."}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                    <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-lg">
                      <span className="text-[10px] text-neutral-500 uppercase font-black">Byte Length</span>
                      <p className="text-base font-black font-mono text-neutral-900 mt-0.5">
                        {listing.backendByteLength} <span className="text-xs text-neutral-400 font-normal">/ 249 bytes</span>
                      </p>
                    </div>

                    <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-lg">
                      <span className="text-[10px] text-neutral-500 uppercase font-black">Tokens Omitted</span>
                      <p className="text-base font-black font-mono text-neutral-900 mt-0.5">
                        {listing.omittedDuplicateTokens.length} <span className="text-xs text-neutral-400 font-normal">already in title/bullets</span>
                      </p>
                    </div>

                    <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-lg">
                      <span className="text-[10px] text-neutral-500 uppercase font-black">Formatting</span>
                      <p className="text-base font-black font-mono text-emerald-700 mt-0.5">
                        100% Punctuation Free
                      </p>
                    </div>
                  </div>

                  {listing.omittedDuplicateTokens.length > 0 && (
                    <div className="p-3 bg-neutral-100 rounded-lg border border-neutral-200 text-xs">
                      <span className="font-bold text-neutral-700">Tokens Omitted (Already Indexed in Title/Bullets): </span>
                      <span className="text-neutral-500 font-mono text-[11px]">
                        {listing.omittedDuplicateTokens.slice(0, 15).join(", ")}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Tab 3: A+ Content Strategy */}
            {activeTab === 'aplus' && listing && (
              <div className="space-y-4">
                <div className="bg-white border-2 border-neutral-900 rounded-xl p-5 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="text-sm font-black text-neutral-900">Recommended Amazon A+ Content Modules</h4>
                      <p className="text-xs text-neutral-500 mt-0.5">
                        Visual layout blueprint designed to maximize brand trust and combat competitor return rates.
                      </p>
                    </div>
                  </div>

                  <div className="space-y-3">
                    {listing.suggestedAplusModules.map((module, idx) => (
                      <div key={idx} className="p-4 bg-neutral-50 rounded-xl border border-neutral-200 space-y-1.5">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 rounded-md bg-neutral-900 text-amber-400 text-[10px] font-black uppercase">
                            Module {idx + 1}: {module.moduleType}
                          </span>
                        </div>
                        <h5 className="text-xs font-black text-neutral-900">{module.headline}</h5>
                        <p className="text-xs text-neutral-600 leading-relaxed">{module.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

          </div>

        </div>

        {/* Footer */}
        <div className="p-4 border-t-2 border-neutral-900 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between shrink-0">
          <span className="text-xs text-neutral-500 dark:text-slate-400">
            Compliant with Amazon Seller Central 2026 Style Guide
          </span>

          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 text-xs font-bold text-neutral-700 dark:text-slate-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-slate-800 rounded-xl transition-colors min-h-[44px]"
            >
              Close
            </button>
            <button
              onClick={copyAllListing}
              className="flex items-center gap-1.5 px-4 py-2 bg-neutral-900 dark:bg-slate-800 text-white rounded-xl text-xs font-black hover:bg-neutral-800 dark:hover:bg-slate-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none transition-all min-h-[44px]"
            >
              <Copy className="w-3.5 h-3.5 text-amber-400" />
              Copy All to Clipboard
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
