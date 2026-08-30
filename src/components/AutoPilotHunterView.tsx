import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { 
  Bot, 
  Play, 
  Pause, 
  Square, 
  RotateCcw, 
  Sparkles, 
  TrendingUp, 
  Target, 
  Search, 
  Clock, 
  ShieldCheck, 
  ArrowRight, 
  Download, 
  Volume2, 
  VolumeX, 
  Terminal, 
  Zap, 
  CheckCircle2, 
  AlertCircle, 
  ExternalLink, 
  Eye, 
  Plus, 
  Filter, 
  Layers, 
  DollarSign, 
  SlidersHorizontal,
  Bookmark,
  ChevronDown,
  ShoppingBag
} from "lucide-react";
import { 
  BlueOceanKeywordResult, 
  AutoPilotConfig, 
  AutoPilotLogEntry, 
  AutoPilotSessionStats,
  SampleProductTitle 
} from "../types";
import { 
  AUTOPILOT_CATEGORIES, 
  AutoPilotHunterSession,
  getCategorySearchAlias
} from "../services/autopilotHunterEngine";
import {
  classifyTitleMatchTier,
  stemWord
} from "../services/titleIntentParser";
import { fetchLiveAmazonTaxonomy, AmazonDepartmentNode } from "../services/amazonTaxonomyCrawler";
import { generateSanitizedCSV } from "../services/blueOceanMethodEngine";
import { dispatchAutoPilotPrimeGap } from "../services/webhookService";
import { sanitizeDisplayText, formatCurrency, formatNumber, isInvalidOrGibberish } from "../utils/sanitizeText";
import { circuitBreakerScraper, CircuitBreakerStatus } from "../services/circuitBreakerScraper";

interface AutoPilotHunterViewProps {
  marketplace: string;
  setMarketplace: (m: string) => void;
  onSaveToWatchlist?: (result: BlueOceanKeywordResult) => void;
  onSendToBlueOceanFinder?: (results: BlueOceanKeywordResult[]) => void;
  savedKeywords?: string[];
}

export const AutoPilotHunterView: React.FC<AutoPilotHunterViewProps> = ({
  marketplace,
  setMarketplace,
  onSaveToWatchlist,
  onSendToBlueOceanFinder,
  savedKeywords = []
}) => {
  // Live Network Circuit Breaker State
  const [networkStatus, setNetworkStatus] = useState<CircuitBreakerStatus>(
    circuitBreakerScraper.getStatus()
  );

  useEffect(() => {
    const unsubscribe = circuitBreakerScraper.subscribe(status => {
      setNetworkStatus(status);
    });
    const timer = setInterval(() => {
      setNetworkStatus(circuitBreakerScraper.getStatus());
    }, 1000);

    return () => {
      unsubscribe();
      clearInterval(timer);
    };
  }, []);

  // Live Taxonomy State
  const [taxonomyNodes, setTaxonomyNodes] = useState<AmazonDepartmentNode[]>([]);

  useEffect(() => {
    fetchLiveAmazonTaxonomy(marketplace.toLowerCase()).then(nodes => {
      if (nodes && nodes.length > 0) {
        setTaxonomyNodes(nodes);
      }
    });
  }, [marketplace]);

  // Autopilot session configuration
  const [categoryName, setCategoryName] = useState<string>("Grocery & Gourmet Food");
  const [durationMinutes, setDurationMinutes] = useState<number>(3);
  const [probeIntervalMs, setProbeIntervalMs] = useState<number>(1500);
  const [strategy, setStrategy] = useState<AutoPilotConfig['explorationStrategy']>("alphabet-matrix");
  const [minGapPercent, setMinGapPercent] = useState<number>(70);
  const [minSearchVolume, setMinSearchVolume] = useState<number>(800);
  const [targetPriceMin, setTargetPriceMin] = useState<number>(15);
  const [targetPriceMax, setTargetPriceMax] = useState<number>(85);
  const [stopAfterGapsFound, setStopAfterGapsFound] = useState<number>(-1);
  const [soundAlerts, setSoundAlerts] = useState<boolean>(true);
  const [seedLeadsText, setSeedLeadsText] = useState<string>("");
  const [strictSeedFiltering, setStrictSeedFiltering] = useState<boolean>(false);
  const [purgeBigBrands, setPurgeBigBrands] = useState<boolean>(true);

  const QUICK_SEED_PRESETS = [
    {
      label: "🍵 Herbal Teas & Infusions",
      keywords: ["tea", "herbal tea", "loose leaf", "tea bags"]
    },
    {
      label: "🧪 Powders & Superfoods",
      keywords: ["powder", "extract powder", "superfood powder", "drink mix"]
    },
    {
      label: "💧 Syrups, Elixirs & Drops",
      keywords: ["syrup", "liquid drops", "concentrate", "elixir"]
    },
    {
      label: "⚡ Electrolytes & Hydration",
      keywords: ["electrolytes", "hydration powder", "zero sugar mix"]
    }
  ];

  // Dynamic Search Alias Binding
  const activeCategoryAlias = useMemo(() => {
    return getCategorySearchAlias(categoryName);
  }, [categoryName]);

  // Runtime State
  const [session, setSession] = useState<AutoPilotHunterSession | null>(null);
  const [sessionStats, setSessionStats] = useState<AutoPilotSessionStats>({
    probesSent: 0,
    suggestionsDiscovered: 0,
    keywordsAudited: 0,
    gapsFound: 0,
    primeGapsFound: 0,
    averageGapPercent: 0,
    highestViabilityFound: 0,
    startTime: Date.now(),
    elapsedSeconds: 0,
    remainingSeconds: 180,
    status: 'idle'
  });

  const [logs, setLogs] = useState<AutoPilotLogEntry[]>([]);
  const [discoveredGaps, setDiscoveredGaps] = useState<BlueOceanKeywordResult[]>([]);
  const [activeFilter, setActiveFilter] = useState<'all' | 'prime' | 'high_volume' | 'ideal_price'>('all');
  const [selectedResult, setSelectedResult] = useState<BlueOceanKeywordResult | null>(null);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [showAdvancedConfig, setShowAdvancedConfig] = useState<boolean>(false);
  const [autoScroll, setAutoScroll] = useState<boolean>(true);
  const [liveDataUnavailable, setLiveDataUnavailable] = useState<boolean>(false);

  const terminalEndRef = useRef<HTMLDivElement | null>(null);
  const sessionRef = useRef<AutoPilotHunterSession | null>(null);

  // Get current category object
  const currentCategoryObj = useMemo(() => {
    return AUTOPILOT_CATEGORIES.find(c => c.name === categoryName || c.alias === activeCategoryAlias) || AUTOPILOT_CATEGORIES[0];
  }, [categoryName, activeCategoryAlias]);

  // Clean up session on unmount
  useEffect(() => {
    return () => {
      if (sessionRef.current) {
        sessionRef.current.stop();
      }
    };
  }, []);

  // Auto-scroll terminal log within its container without scrolling the main window
  useEffect(() => {
    if (autoScroll && terminalEndRef.current) {
      terminalEndRef.current.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
    }
  }, [logs, autoScroll]);

  // Audio tone synthesizer for gap alerts
  const playAlertChime = () => {
    if (!soundAlerts) return;
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
      osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.15); // A5
      gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.35);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.35);
    } catch {
      // Audio context might be restricted before interaction
    }
  };

  // Start Autopilot Session
  const handleStart = useCallback(() => {
    if (sessionStats.status === 'running') return;

    const parsedSeedLeads = seedLeadsText
      .split(/[\n,]/)
      .map(s => s.trim())
      .filter(Boolean);

    const config: AutoPilotConfig = {
      marketplace,
      category: categoryName,
      categoryAlias: activeCategoryAlias,
      durationMinutes,
      probeIntervalMs,
      explorationStrategy: strategy,
      minGapPercent,
      minSearchVolume,
      targetPriceMin,
      targetPriceMax,
      soundAlerts,
      autoSaveGaps: true,
      stopAfterGapsFound,
      customSeedPrefixes: [],
      seedLeads: parsedSeedLeads,
      strictSeedFiltering,
      purgeBigBrands
    };

    const newSession = new AutoPilotHunterSession(config);
    sessionRef.current = newSession;
    setSession(newSession);

    // Attach callbacks
    newSession.onLog = (newLog) => {
      setLogs(prev => [...prev.slice(-120), newLog]);
    };

    newSession.onStatsUpdate = (stats) => {
      setSessionStats(stats);
    };

    newSession.onGapDiscovered = (gap) => {
      setDiscoveredGaps(prev => [gap, ...prev]);
      playAlertChime();
      dispatchAutoPilotPrimeGap(gap, categoryName).catch(err => {
        console.error("AutoPilot webhook dispatch error:", err);
      });
    };

    newSession.onComplete = () => {
      // Completed callback
    };

    setLiveDataUnavailable(false);
    newSession.start();
  }, [
    sessionStats.status,
    marketplace,
    categoryName,
    activeCategoryAlias,
    durationMinutes,
    probeIntervalMs,
    strategy,
    minGapPercent,
    minSearchVolume,
    targetPriceMin,
    targetPriceMax,
    soundAlerts,
    stopAfterGapsFound
  ]);

  const handlePause = useCallback(() => {
    if (sessionRef.current) {
      sessionRef.current.pause();
    }
  }, []);

  const handleResume = useCallback(() => {
    if (sessionRef.current) {
      sessionRef.current.resume();
    }
  }, []);

  const handleStop = useCallback(() => {
    if (sessionRef.current) {
      sessionRef.current.stop('user_stopped');
    }
  }, []);

  const handleReset = useCallback(() => {
    if (sessionRef.current) {
      sessionRef.current.stop();
      sessionRef.current = null;
    }
    setSession(null);
    setLogs([]);
    setDiscoveredGaps([]);
    setSessionStats({
      probesSent: 0,
      suggestionsDiscovered: 0,
      keywordsAudited: 0,
      gapsFound: 0,
      primeGapsFound: 0,
      averageGapPercent: 0,
      highestViabilityFound: 0,
      startTime: Date.now(),
      elapsedSeconds: 0,
      remainingSeconds: durationMinutes > 0 ? durationMinutes * 60 : 0,
      status: 'idle'
    });
  }, [durationMinutes]);

  // Export CSV
  const handleExportCSV = () => {
    if (discoveredGaps.length === 0 || liveDataUnavailable) return;
    const csvContent = generateSanitizedCSV(discoveredGaps, marketplace);
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", `amazon-autopilot-gaps-${categoryName.toLowerCase().replace(/[^a-z0-9]/g, "-")}-${marketplace}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Filter Discovered Gaps
  const filteredGaps = useMemo(() => {
    return discoveredGaps.filter(item => {
      if (searchTerm) {
        const q = searchTerm.toLowerCase();
        if (!item.keyword.toLowerCase().includes(q) && !item.coreNoun.toLowerCase().includes(q)) {
          return false;
        }
      }
      if (activeFilter === 'prime') {
        return item.notInTitlePercent >= 70;
      }
      if (activeFilter === 'high_volume') {
        return item.estimatedMonthlySearches >= 2500;
      }
      if (activeFilter === 'ideal_price') {
        return item.avgPrice >= 25 && item.avgPrice <= 85;
      }
      return true;
    });
  }, [discoveredGaps, activeFilter, searchTerm]);

  // Format MM:SS
  const formatTime = (totalSec: number) => {
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="space-y-6">
      
      {/* Fail-Closed Live Data Error Alert Banner */}
      {liveDataUnavailable && (
        <div id="autopilot-live-error-banner" className="p-4 bg-rose-100 dark:bg-rose-950/80 border-2 border-rose-600 dark:border-rose-800 rounded-2xl text-rose-950 dark:text-rose-100 font-bold text-sm shadow-md flex items-center gap-3">
          <AlertCircle className="w-6 h-6 text-rose-600 dark:text-rose-400 shrink-0" />
          <span>❌ Live Amazon Data Unavailable: The request to Amazon was throttled or blocked. Analysis halted to ensure zero fake data.</span>
        </div>
      )}

      {/* 1. Header & Autonomous Control Mission Bar */}
      <div className="p-6 bg-white border-2 border-neutral-900 rounded-3xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="p-2 bg-amber-400 border-2 border-neutral-900 rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                <Bot className="w-5 h-5 text-neutral-950" />
              </span>
              <h2 className="text-xl font-black tracking-tight text-neutral-950">
                Auto-Pilot Product &amp; Relevancy Gap Hunter
              </h2>
              <span className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-full border-2 border-neutral-900 ${
                sessionStats.status === 'running' 
                  ? 'bg-emerald-400 text-neutral-950 animate-pulse' 
                  : sessionStats.status === 'paused'
                  ? 'bg-amber-300 text-neutral-950'
                  : sessionStats.status === 'completed'
                  ? 'bg-blue-300 text-neutral-950'
                  : 'bg-neutral-200 text-neutral-700'
              }`}>
                {sessionStats.status === 'running' ? '● AUTONOMOUS PROBING LIVE' : sessionStats.status.toUpperCase()}
              </span>

              {/* Network Breaker Health Badge */}
              <span
                id="autopilot-network-health-badge"
                className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-full border-2 border-neutral-900 font-mono shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] ${
                  networkStatus.state === 'CLOSED' || networkStatus.state === 'HALF_OPEN'
                    ? 'bg-emerald-100 text-emerald-950 border-emerald-600'
                    : 'bg-amber-300 text-amber-950 border-amber-600'
                }`}
              >
                {networkStatus.state === 'CLOSED' || networkStatus.state === 'HALF_OPEN'
                  ? '🟢 Live Amazon Connection: OK'
                  : `🟡 Cooling Down (Resuming in ${networkStatus.retryAfter}s)`}
              </span>
            </div>
            <p className="text-xs font-semibold text-neutral-600 max-w-3xl">
              Autonomously explores <strong>Amazon.{marketplace.toLowerCase()}</strong> across selected product departments using clean natural root tokens and dynamic search aliases. Automatically types exploratory probe vectors, collects real-time customer autocomplete keywords, and audits page-1 competitor titles to surface high-demand products with zero title competition (Blue Ocean Relevancy Gaps).
            </p>
          </div>

          {/* Quick Action Control Buttons */}
          <div className="flex items-center gap-2 shrink-0">
            {sessionStats.status !== 'running' ? (
              <button
                id="autopilot-start-btn"
                onClick={sessionStats.status === 'paused' ? handleResume : handleStart}
                className="flex items-center gap-2 px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-neutral-950 font-black text-xs uppercase tracking-wider rounded-2xl border-2 border-neutral-900 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer"
              >
                <Play className="w-4 h-4 fill-neutral-950" />
                {sessionStats.status === 'paused' ? 'Resume Hunter' : 'Launch Auto-Pilot'}
              </button>
            ) : (
              <button
                id="autopilot-pause-btn"
                onClick={handlePause}
                className="flex items-center gap-2 px-4 py-2.5 bg-amber-400 hover:bg-amber-300 text-neutral-950 font-black text-xs uppercase tracking-wider rounded-2xl border-2 border-neutral-900 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer"
              >
                <Pause className="w-4 h-4 fill-neutral-950" />
                Pause
              </button>
            )}

            {sessionStats.status === 'running' && (
              <button
                id="autopilot-stop-btn"
                onClick={handleStop}
                className="flex items-center gap-2 px-4 py-2.5 bg-rose-500 hover:bg-rose-400 text-white font-black text-xs uppercase tracking-wider rounded-2xl border-2 border-neutral-900 shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] hover:-translate-y-0.5 active:translate-y-0 transition-all cursor-pointer"
              >
                <Square className="w-4 h-4 fill-white" />
                Stop
              </button>
            )}

            <button
              id="autopilot-reset-btn"
              onClick={handleReset}
              disabled={sessionStats.status === 'running'}
              className="p-2.5 bg-neutral-100 dark:bg-slate-800 hover:bg-neutral-200 dark:hover:bg-slate-700 disabled:opacity-50 text-neutral-800 dark:text-slate-200 rounded-2xl border-2 border-neutral-900 dark:border-slate-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none transition-all cursor-pointer"
              title="Reset Session & Clear Logs"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              id="autopilot-sound-toggle"
              onClick={() => setSoundAlerts(!soundAlerts)}
              className={`p-2.5 rounded-2xl border-2 border-neutral-900 dark:border-slate-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none transition-all cursor-pointer ${
                soundAlerts ? 'bg-indigo-100 dark:bg-indigo-950 text-indigo-900 dark:text-indigo-300' : 'bg-neutral-100 dark:bg-slate-800 text-neutral-400 dark:text-slate-500'
              }`}
              title={soundAlerts ? "Gap Chime Sound Alerts Enabled" : "Sound Alerts Muted"}
            >
              {soundAlerts ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* 2. Mission Settings Form */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 pt-4 border-t-2 border-neutral-200 dark:border-slate-800">
          
          {/* Marketplace & Category Selection */}
          <div className="space-y-1">
            <label className="text-[10px] font-black uppercase tracking-wider text-neutral-700 dark:text-slate-300 block">
              1. Amazon Marketplace
            </label>
            <div className="flex items-center gap-1.5">
              <select
                id="autopilot-marketplace-select"
                value={marketplace}
                onChange={(e) => setMarketplace(e.target.value)}
                disabled={sessionStats.status === 'running'}
                className="w-full p-2.5 bg-neutral-50 dark:bg-slate-950 font-black text-xs text-neutral-950 dark:text-slate-100 border-2 border-neutral-900 dark:border-slate-800 rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none focus:outline-none"
              >
                <option value="US">🇺🇸 Amazon.com (United States)</option>
                <option value="UK">🇬🇧 Amazon.co.uk (United Kingdom)</option>
                <option value="DE">🇩🇪 Amazon.de (Germany / EU)</option>
                <option value="CA">🇨🇦 Amazon.ca (Canada)</option>
              </select>
            </div>
          </div>

          {/* Amazon Category Department */}
          <div className="space-y-1">
            <label className="text-[10px] font-black uppercase tracking-wider text-neutral-700 dark:text-slate-300 block">
              2. Product Category Department
            </label>
            <select
              id="autopilot-category-select"
              value={categoryName}
              onChange={(e) => setCategoryName(e.target.value)}
              disabled={sessionStats.status === 'running'}
              className="w-full p-2.5 bg-neutral-50 dark:bg-slate-950 font-black text-xs text-neutral-950 dark:text-slate-100 border-2 border-neutral-900 dark:border-slate-800 rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none focus:outline-none"
            >
              {taxonomyNodes.length > 0 ? (
                taxonomyNodes.map(dept => (
                  <optgroup key={dept.departmentId} label={`📁 ${dept.departmentName}`}>
                    <option value={dept.departmentName}>
                      [i={getCategorySearchAlias(dept.departmentName)}] {dept.departmentName}
                    </option>
                    {dept.subCategories && dept.subCategories.map(sub => (
                      <option key={sub.id} value={sub.name}>
                        ↳ [i={getCategorySearchAlias(sub.name)}] {sub.path || sub.name}
                      </option>
                    ))}
                  </optgroup>
                ))
              ) : (
                AUTOPILOT_CATEGORIES.map(cat => (
                  <option key={cat.name} value={cat.name}>
                    {cat.name} (alias: i={cat.alias})
                  </option>
                ))
              )}
            </select>
          </div>

          {/* Timed Session Duration */}
          <div className="space-y-1">
            <label className="text-[10px] font-black uppercase tracking-wider text-neutral-700 dark:text-slate-300 block">
              3. Timed Session Duration
            </label>
            <select
              id="autopilot-duration-select"
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              disabled={sessionStats.status === 'running'}
              className="w-full p-2.5 bg-neutral-50 dark:bg-slate-950 font-black text-xs text-neutral-950 dark:text-slate-100 border-2 border-neutral-900 dark:border-slate-800 rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none focus:outline-none"
            >
              <option value={1}>⚡ 1 Minute Sprint (~40 Probes)</option>
              <option value={3}>⏱️ 3 Minutes Standard (~120 Probes)</option>
              <option value={5}>🎯 5 Minutes Deep Audit (~200 Probes)</option>
              <option value={10}>🔬 10 Minutes Extensive (~400 Probes)</option>
              <option value={15}>🏆 15 Minutes Exhaustive</option>
              <option value={-1}>♾️ Continuous (Until Stopped)</option>
            </select>
          </div>

          {/* Autonomous Strategy */}
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-black uppercase tracking-wider text-neutral-700 dark:text-slate-300 block">
                4. Exploration Strategy
              </label>
              <button
                type="button"
                onClick={() => setShowAdvancedConfig(!showAdvancedConfig)}
                className="text-[9px] font-black uppercase text-indigo-700 dark:text-indigo-400 hover:text-indigo-900 dark:hover:text-indigo-300 flex items-center gap-0.5"
              >
                <SlidersHorizontal className="w-3 h-3" />
                {showAdvancedConfig ? 'Less' : 'Filters'}
              </button>
            </div>
            <select
              id="autopilot-strategy-select"
              value={strategy}
              onChange={(e) => setStrategy(e.target.value as any)}
              disabled={sessionStats.status === 'running'}
              className="w-full p-2.5 bg-neutral-50 dark:bg-slate-950 font-black text-xs text-neutral-950 dark:text-slate-100 border-2 border-neutral-900 dark:border-slate-800 rounded-xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none focus:outline-none"
            >
              <option value="alphabet-matrix">🔤 Alphabet Matrix (A-Z customer queries)</option>
              <option value="modifier-expansion">⚡ Commercial Modifiers (Organic/Travel/Set)</option>
              <option value="high-margin-probe">💎 High Margin Premium ($25 - $85)</option>
              <option value="category-roots">🌱 Core Department Root Taxonomy</option>
              <option value="random-hybrid">🎲 Dynamic Multi-Vector Hybrid</option>
            </select>
          </div>
        </div>

        {/* Collapsible Advanced Filters */}
        {showAdvancedConfig && (
          <div className="p-4 bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-300 dark:border-slate-800 rounded-2xl grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="text-[10px] font-black uppercase tracking-wider text-neutral-700 dark:text-slate-300 block mb-1">
                Min Relevancy Gap % ({minGapPercent}%)
              </label>
              <input
                type="range"
                min={40}
                max={90}
                step={5}
                value={minGapPercent}
                onChange={(e) => setMinGapPercent(Number(e.target.value))}
                disabled={sessionStats.status === 'running'}
                className="w-full accent-indigo-600"
              />
              <span className="text-[10px] text-neutral-500 dark:text-slate-400 font-semibold">Flag if ≥{minGapPercent}% missing in title</span>
            </div>

            <div>
              <label className="text-[10px] font-black uppercase tracking-wider text-neutral-700 dark:text-slate-300 block mb-1">
                Min Monthly Searches ({minSearchVolume.toLocaleString()})
              </label>
              <input
                type="range"
                min={300}
                max={5000}
                step={100}
                value={minSearchVolume}
                onChange={(e) => setMinSearchVolume(Number(e.target.value))}
                disabled={sessionStats.status === 'running'}
                className="w-full accent-indigo-600"
              />
              <span className="text-[10px] text-neutral-500 dark:text-slate-400 font-semibold">Min Helium 10/ABA Volume</span>
            </div>

            <div>
              <label className="text-[10px] font-black uppercase tracking-wider text-neutral-700 dark:text-slate-300 block mb-1">
                Target Price Range (${targetPriceMin} - ${targetPriceMax})
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  value={targetPriceMin}
                  onChange={(e) => setTargetPriceMin(Number(e.target.value))}
                  disabled={sessionStats.status === 'running'}
                  className="w-16 p-1.5 text-xs font-bold bg-white dark:bg-slate-900 border border-neutral-300 dark:border-slate-700 rounded-lg text-center text-neutral-900 dark:text-slate-100"
                />
                <span className="text-neutral-500 dark:text-slate-400">to</span>
                <input
                  type="number"
                  value={targetPriceMax}
                  onChange={(e) => setTargetPriceMax(Number(e.target.value))}
                  disabled={sessionStats.status === 'running'}
                  className="w-16 p-1.5 text-xs font-bold bg-white dark:bg-slate-900 border border-neutral-300 dark:border-slate-700 rounded-lg text-center text-neutral-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="text-[10px] font-black uppercase tracking-wider text-neutral-700 dark:text-slate-300 block mb-1">
                Auto-Stop Goal Limit
              </label>
              <select
                value={stopAfterGapsFound}
                onChange={(e) => setStopAfterGapsFound(Number(e.target.value))}
                disabled={sessionStats.status === 'running'}
                className="w-full p-1.5 text-xs font-bold bg-white dark:bg-slate-900 border border-neutral-300 dark:border-slate-700 rounded-lg text-neutral-900 dark:text-slate-100"
              >
                <option value={5}>Stop after 5 Prime Gaps</option>
                <option value={10}>Stop after 10 Prime Gaps</option>
                <option value={25}>Stop after 25 Prime Gaps</option>
                <option value={-1}>No Limit (Run Full Duration)</option>
              </select>
            </div>
          </div>
        )}

        {/* Seed Leads & Format Focus Card */}
        <div className="pt-4 border-t-2 border-neutral-200 dark:border-slate-800 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="p-1.5 bg-indigo-100 dark:bg-indigo-950/60 border-2 border-neutral-900 dark:border-slate-700 rounded-xl">
                <Sparkles className="w-4 h-4 text-indigo-700 dark:text-indigo-400" />
              </span>
              <div>
                <label className="text-xs font-black uppercase tracking-wider text-neutral-950 dark:text-white block">
                  Seed Leads &amp; Format Focus (Optional)
                </label>
                <p className="text-[11px] text-neutral-600 dark:text-slate-400 font-medium">
                  Specify focus keywords or format roots (1 per line). Probing strategies will attach prefixes and suffixes directly to these terms.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 shrink-0 flex-wrap">
              {/* Purge Big Brands Checkbox */}
              <label className="flex items-center gap-2 px-3 py-1.5 bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl cursor-pointer select-none">
                <input
                  id="autopilot-purge-brands-checkbox"
                  type="checkbox"
                  checked={purgeBigBrands}
                  onChange={(e) => setPurgeBigBrands(e.target.checked)}
                  disabled={sessionStats.status === 'running'}
                  className="w-4 h-4 accent-indigo-600 rounded border-neutral-900 dark:border-slate-700 cursor-pointer"
                />
                <span className="text-xs font-black text-neutral-900 dark:text-slate-200">
                  Auto-Purge Big Brands &amp; Trademarks
                </span>
              </label>

              {/* Strict Mode Checkbox */}
              <label className="flex items-center gap-2 px-3 py-1.5 bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl cursor-pointer select-none">
                <input
                  id="autopilot-strict-seed-checkbox"
                  type="checkbox"
                  checked={strictSeedFiltering}
                  onChange={(e) => setStrictSeedFiltering(e.target.checked)}
                  disabled={sessionStats.status === 'running'}
                  className="w-4 h-4 accent-indigo-600 rounded border-neutral-900 dark:border-slate-700 cursor-pointer"
                />
                <span className="text-xs font-black text-neutral-900 dark:text-slate-200">
                  Strict Mode: Only explore phrases containing these keywords
                </span>
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <textarea
              id="autopilot-seed-leads-textarea"
              rows={3}
              value={seedLeadsText}
              onChange={(e) => setSeedLeadsText(e.target.value)}
              disabled={sessionStats.status === 'running'}
              placeholder={`Enter focus keywords or formats (1 per line), e.g.:\npowder\ntea\nsyrup\nextract\nelectrolytes`}
              className="w-full p-3 bg-neutral-50 dark:bg-slate-950 font-mono text-xs text-neutral-950 dark:text-slate-100 border-2 border-neutral-900 dark:border-slate-800 rounded-2xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
            />

            {/* Quick Preset Chips */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-neutral-500 dark:text-slate-400">
                Quick Presets:
              </span>
              {QUICK_SEED_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setSeedLeadsText(preset.keywords.join("\n"))}
                  disabled={sessionStats.status === 'running'}
                  className="px-2.5 py-1 bg-white dark:bg-slate-900 hover:bg-neutral-100 dark:hover:bg-slate-800 disabled:opacity-50 text-neutral-800 dark:text-slate-200 text-xs font-bold rounded-xl border border-neutral-300 dark:border-slate-700 shadow-sm transition-all cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Live HUD Telemetry Metrics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        
        {/* Timer / Status Card */}
        <div className="p-4 bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-2xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
          <div className="flex items-center justify-between text-neutral-500 dark:text-slate-400 mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider">Mission Clock</span>
            <Clock className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
          </div>
          <div className="text-xl font-black text-neutral-950 dark:text-white font-mono">
            {durationMinutes > 0 ? formatTime(sessionStats.remainingSeconds) : formatTime(sessionStats.elapsedSeconds)}
          </div>
          <div className="text-[10px] font-bold text-neutral-600 dark:text-slate-400 mt-0.5">
            {durationMinutes > 0 ? `Elapsed: ${formatTime(sessionStats.elapsedSeconds)}` : 'Continuous Mode'}
          </div>
        </div>

        {/* Prime Gaps Found */}
        <div className="p-4 bg-amber-50 dark:bg-amber-950/50 border-2 border-neutral-900 dark:border-amber-800 rounded-2xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
          <div className="flex items-center justify-between text-neutral-600 mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider text-amber-900">🎯 Prime Gaps</span>
            <Target className="w-3.5 h-3.5 text-amber-700" />
          </div>
          <div className="text-xl font-black text-amber-950 dark:text-white">
            {sessionStats.primeGapsFound}
          </div>
          <div className="text-[10px] font-black text-amber-800 dark:text-amber-400 mt-0.5">
            {sessionStats.gapsFound} Total Gaps Detected
          </div>
        </div>

        {/* Amazon Probes Sent */}
        <div className="p-4 bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-2xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
          <div className="flex items-center justify-between text-neutral-500 dark:text-slate-400 mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider">Amazon Probes</span>
            <Search className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="text-xl font-black text-neutral-950 dark:text-white">
            {sessionStats.probesSent}
          </div>
          <div className="text-[10px] font-bold text-neutral-600 dark:text-slate-400 mt-0.5">
            {sessionStats.suggestionsDiscovered} Autocompletes
          </div>
        </div>

        {/* First Page Titles Audited */}
        <div className="p-4 bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-2xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
          <div className="flex items-center justify-between text-neutral-500 dark:text-slate-400 mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider">Competitors Audited</span>
            <Layers className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
          </div>
          <div className="text-xl font-black text-neutral-950 dark:text-white">
            {sessionStats.keywordsAudited * 10}
          </div>
          <div className="text-[10px] font-bold text-neutral-600 dark:text-slate-400 mt-0.5">
            {sessionStats.keywordsAudited} Query Phrases
          </div>
        </div>

        {/* Avg Gap % */}
        <div className="p-4 bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-2xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
          <div className="flex items-center justify-between text-neutral-500 dark:text-slate-400 mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider">Avg Title Gap</span>
            <TrendingUp className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
          </div>
          <div className="text-xl font-black text-neutral-950 dark:text-white">
            {sessionStats.averageGapPercent > 0 ? `${sessionStats.averageGapPercent}%` : '—'}
          </div>
          <div className="text-[10px] font-bold text-neutral-600 dark:text-slate-400 mt-0.5">
            Not in Competitor Titles
          </div>
        </div>

        {/* Peak Viability */}
        <div className="p-4 bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-2xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
          <div className="flex items-center justify-between text-neutral-500 dark:text-slate-400 mb-1">
            <span className="text-[10px] font-black uppercase tracking-wider">Top Viability</span>
            <Zap className="w-3.5 h-3.5 text-amber-500" />
          </div>
          <div className="text-xl font-black text-neutral-950 dark:text-white">
            {sessionStats.highestViabilityFound > 0 ? `${sessionStats.highestViabilityFound}/100` : '—'}
          </div>
          <div className="text-[10px] font-bold text-neutral-600 dark:text-slate-400 mt-0.5">
            Blue Ocean Method Score
          </div>
        </div>

      </div>

      {/* 4. Split-Screen Workspace: Live Terminal on Left, Discovered Gaps Feed on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: Live Amazon Search Simulation Terminal (5 cols) */}
        <div className="lg:col-span-5 space-y-3">
          <div className="p-4 bg-neutral-950 text-neutral-100 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none flex flex-col h-64 md:h-[580px]">
            
            {/* Terminal Top Bar */}
            <div className="flex items-center justify-between pb-3 border-b border-neutral-800 shrink-0">
              <div className="flex items-center gap-2">
                <div className="flex gap-1.5">
                  <div className="w-3 h-3 rounded-full bg-rose-500"></div>
                  <div className="w-3 h-3 rounded-full bg-amber-500"></div>
                  <div className="w-3 h-3 rounded-full bg-emerald-500"></div>
                </div>
                <span className="text-[11px] font-mono font-bold text-neutral-400 ml-1 flex items-center gap-1.5">
                  <Terminal className="w-3.5 h-3.5 text-emerald-400" />
                  amazon_{marketplace.toLowerCase()}_crawler.sh
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setAutoScroll(!autoScroll)}
                  className={`text-[9px] font-black uppercase px-2 py-0.5 rounded border ${
                    autoScroll ? 'bg-neutral-800 text-emerald-400 border-emerald-500/40' : 'bg-neutral-900 text-neutral-500 border-neutral-700'
                  }`}
                  title="Toggle Auto-Scroll"
                >
                  Auto-Scroll: {autoScroll ? 'ON' : 'OFF'}
                </button>
                <button
                  onClick={() => setLogs([])}
                  className="text-[9px] font-black uppercase px-2 py-0.5 rounded bg-neutral-900 text-neutral-400 hover:text-white border border-neutral-700"
                >
                  Clear
                </button>
              </div>
            </div>

            {/* Terminal Body */}
            <div className="flex-1 overflow-y-auto p-2 font-mono text-xs space-y-2 mt-2 select-text">
              {logs.length === 0 ? (
                <div className="text-center py-20 text-neutral-500 space-y-2 font-sans">
                  <Bot className="w-10 h-10 text-neutral-600 mx-auto stroke-1" />
                  <p className="font-bold text-sm text-neutral-400">Autonomous Auto-Pilot is in Standby</p>
                  <p className="text-xs text-neutral-600 max-w-xs mx-auto">
                    Click <strong>"Launch Auto-Pilot"</strong> above to begin automated crawling of Amazon autocomplete suggestions and product title gap verification.
                  </p>
                </div>
              ) : (
                logs.map((log) => {
                  let badgeColor = "text-neutral-400";
                  let bgHighlight = "";
                  if (log.type === 'gap_found') {
                    badgeColor = "text-amber-300 font-bold";
                    bgHighlight = "bg-amber-950/40 border border-amber-500/30 p-2 rounded-xl";
                  } else if (log.type === 'probe') {
                    badgeColor = "text-purple-400";
                  } else if (log.type === 'autocomplete') {
                    badgeColor = "text-blue-400";
                  } else if (log.type === 'system') {
                    badgeColor = "text-emerald-400 font-bold";
                  } else if (log.type === 'alert') {
                    badgeColor = "text-rose-400";
                  }

                  return (
                    <div key={log.id} className={`leading-relaxed text-[11px] ${bgHighlight}`}>
                      <span className="text-neutral-600 text-[10px] mr-1.5">
                        [{new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}]
                      </span>
                      <span className={badgeColor}>
                        {log.message}
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={terminalEndRef} />
            </div>

            {/* Terminal Status Footer */}
            <div className="pt-2 border-t border-neutral-800 text-[10px] font-mono text-neutral-400 flex items-center justify-between shrink-0">
              <span className="flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${sessionStats.status === 'running' ? 'bg-emerald-400 animate-ping' : 'bg-neutral-600'}`}></span>
                Target: {categoryName} (i={activeCategoryAlias})
              </span>
              <span>Speed: {(probeIntervalMs / 1000).toFixed(1)}s/probe</span>
            </div>

          </div>
        </div>

        {/* Right Column: Live Discovered Gaps Feed (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          <div className="p-6 bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-4">
            
            {/* Discovered Gaps Header & Quick Filters */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b-2 border-neutral-200 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <span className="p-1.5 bg-amber-300 border-2 border-neutral-900 dark:border-slate-800 rounded-xl">
                  <Target className="w-4 h-4 text-neutral-950" />
                </span>
                <div>
                  <h3 className="text-base font-black text-neutral-950 dark:text-white">
                    Discovered Product Gaps ({discoveredGaps.length})
                  </h3>
                  <p className="text-[11px] font-semibold text-neutral-600 dark:text-slate-400">
                    Verified through Blue Ocean Title Relevancy &amp; Helium 10/ABA Volume Models
                  </p>
                </div>
              </div>

              {/* Action Buttons: CSV Export & Transfer */}
              <div className="flex items-center gap-2">
                {onSendToBlueOceanFinder && discoveredGaps.length > 0 && (
                  <button
                    onClick={() => onSendToBlueOceanFinder(discoveredGaps)}
                    className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-900 dark:bg-slate-800 hover:bg-neutral-800 text-white rounded-xl text-xs font-black border border-neutral-900 dark:border-slate-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none transition-all"
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                    Open in Table ({discoveredGaps.length})
                  </button>
                )}

                <button
                  id="autopilot-export-csv-btn"
                  onClick={handleExportCSV}
                  disabled={discoveredGaps.length === 0}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-100 dark:bg-slate-800 hover:bg-neutral-200 dark:hover:bg-slate-700 disabled:opacity-50 text-neutral-900 dark:text-slate-100 rounded-xl text-xs font-black border border-neutral-900 dark:border-slate-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none transition-all cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </button>
              </div>
            </div>

            {/* Filter Pills & Live Search */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
                <button
                  onClick={() => setActiveFilter('all')}
                  className={`px-3 py-1 text-xs font-black rounded-xl border-2 transition-all ${
                    activeFilter === 'all'
                      ? 'bg-neutral-900 text-white border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]'
                      : 'bg-neutral-100 text-neutral-700 border-transparent hover:border-neutral-300'
                  }`}
                >
                  All Gaps ({discoveredGaps.length})
                </button>
                <button
                  onClick={() => setActiveFilter('prime')}
                  className={`px-3 py-1 text-xs font-black rounded-xl border-2 transition-all ${
                    activeFilter === 'prime'
                      ? 'bg-amber-400 text-neutral-950 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]'
                      : 'bg-neutral-100 text-neutral-700 border-transparent hover:border-neutral-300'
                  }`}
                >
                  🎯 Prime Gaps (≥70% Gap)
                </button>
                <button
                  onClick={() => setActiveFilter('high_volume')}
                  className={`px-3 py-1 text-xs font-black rounded-xl border-2 transition-all ${
                    activeFilter === 'high_volume'
                      ? 'bg-indigo-600 text-white border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]'
                      : 'bg-neutral-100 text-neutral-700 border-transparent hover:border-neutral-300'
                  }`}
                >
                  🔥 High Volume (≥2.5k)
                </button>
                <button
                  onClick={() => setActiveFilter('ideal_price')}
                  className={`px-3 py-1 text-xs font-black rounded-xl border-2 transition-all ${
                    activeFilter === 'ideal_price'
                      ? 'bg-emerald-500 text-neutral-950 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]'
                      : 'bg-neutral-100 text-neutral-700 border-transparent hover:border-neutral-300'
                  }`}
                >
                  💵 Sweet Spot ($25-$85)
                </button>
              </div>

              {/* Quick Search */}
              <div className="relative w-full sm:w-48">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Filter findings..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-8 pr-2.5 py-1 text-xs font-bold bg-neutral-50 border-2 border-neutral-300 rounded-xl focus:border-neutral-900 focus:outline-none"
                />
              </div>
            </div>

            {/* Findings List */}
            <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
              {filteredGaps.length === 0 ? (
                <div className="p-12 text-center border-2 border-dashed border-neutral-300 rounded-2xl bg-neutral-50 space-y-2">
                  <Target className="w-8 h-8 text-neutral-400 mx-auto" />
                  <p className="font-bold text-sm text-neutral-700">No Gaps Matching Filter</p>
                  <p className="text-xs text-neutral-500 max-w-sm mx-auto">
                    {sessionStats.status === 'running' 
                      ? 'Auto-Pilot is actively probing Amazon. High-relevancy gaps will appear here automatically...'
                      : 'Launch the Auto-Pilot session above to start discovering high-demand unserved product niches.'}
                  </p>
                </div>
              ) : (
                filteredGaps.map((item) => {
                  const isSaved = savedKeywords.includes(item.keyword);

                  return (
                    <div 
                      key={item.id}
                      className="p-4 bg-white border-2 border-neutral-900 rounded-2xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] transition-all space-y-3"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-sm font-black text-neutral-950">
                              {sanitizeDisplayText(item.keyword)}
                            </span>
                            <span className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full border ${
                              item.opportunityLevel === 'Prime Gap'
                                ? 'bg-amber-300 text-neutral-950 border-neutral-900'
                                : 'bg-blue-100 text-blue-900 border-blue-300'
                            }`}>
                              {item.status}
                            </span>
                            {item.category && (
                              <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-700 border border-neutral-200">
                                {item.category}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-neutral-600 font-medium">
                            {sanitizeDisplayText(item.details)}
                          </p>
                        </div>

                        {/* Viability Score Badge */}
                        <div className="text-right shrink-0">
                          <div className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border-2 border-neutral-900 text-xs font-black shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] ${
                            item.viabilityScore >= 80 
                              ? 'bg-amber-400 text-neutral-950' 
                              : item.viabilityScore >= 60 
                              ? 'bg-emerald-300 text-neutral-950' 
                              : 'bg-neutral-200 text-neutral-800'
                          }`}>
                            <Zap className="w-3 h-3 fill-neutral-950" />
                            {item.viabilityScore}/100
                          </div>
                        </div>
                      </div>

                      {/* 4 Metric Chips */}
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-neutral-100 text-xs">
                        
                        {/* 1. Relevancy Gap % */}
                        <div className="p-2 bg-neutral-50 rounded-xl border border-neutral-200">
                          <span className="text-[10px] font-black uppercase tracking-wider text-neutral-500 block">
                            Relevancy Gap
                          </span>
                          <span className="font-black text-sm text-neutral-950">
                            {item.notInTitlePercent}% <span className="text-[10px] font-medium text-neutral-500">Not in Title</span>
                          </span>
                        </div>

                        {/* 2. Monthly Searches & SFR */}
                        <div className="p-2 bg-neutral-50 rounded-xl border border-neutral-200">
                          <span className="text-[10px] font-black uppercase tracking-wider text-neutral-500 block">
                            Helium 10 / ABA Demand
                          </span>
                          <span className="font-black text-sm text-neutral-950">
                            {formatNumber(item.estimatedMonthlySearches)}<span className="text-[10px] font-semibold text-neutral-500">/mo</span>
                          </span>
                          {item.estimatedSearchFrequencyRank && item.estimatedSearchFrequencyRank < 3000000 && (
                            <span className="text-[9px] font-black block text-purple-700">
                              SFR #{item.estimatedSearchFrequencyRank >= 1000 ? `${(item.estimatedSearchFrequencyRank / 1000).toFixed(1)}k` : item.estimatedSearchFrequencyRank}
                            </span>
                          )}
                        </div>

                        {/* 3. Avg Price */}
                        <div className="p-2 bg-neutral-50 rounded-xl border border-neutral-200">
                          <span className="text-[10px] font-black uppercase tracking-wider text-neutral-500 block">
                            Avg Selling Price
                          </span>
                          <span className="font-black text-sm text-neutral-950">
                            {formatCurrency(item.avgPrice)}
                          </span>
                          <span className="text-[9px] font-semibold text-neutral-500 block truncate">
                            {item.priceCategory}
                          </span>
                        </div>

                        {/* 4. Top 3 Click Share */}
                        <div className="p-2 bg-neutral-50 rounded-xl border border-neutral-200">
                          <span className="text-[10px] font-black uppercase tracking-wider text-neutral-500 block">
                            Top 3 Click Share
                          </span>
                          <span className="font-black text-sm text-blue-900">
                            ~{item.searchVolumeEvidence?.top3ClickShareEst || 50}%
                          </span>
                          <span className="text-[9px] font-semibold text-neutral-500 block">
                            {item.evergreenStatus}
                          </span>
                        </div>

                      </div>

                      {/* Action Buttons */}
                      <div className="flex items-center justify-between pt-1">
                        <button
                          onClick={() => setSelectedResult(item)}
                          className="flex items-center gap-1.5 text-xs font-black text-neutral-800 hover:text-neutral-950 underline underline-offset-2"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          Inspect 10 Competitor Titles &amp; Evidence
                        </button>

                        <div className="flex items-center gap-2">
                          <a
                            href={`https://www.amazon.${marketplace.toLowerCase() === 'us' ? 'com' : marketplace.toLowerCase()}/s?k=${encodeURIComponent(item.keyword)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-1 px-2.5 py-1 text-[11px] font-bold text-neutral-700 dark:text-slate-300 bg-neutral-100 dark:bg-slate-800 hover:bg-neutral-200 dark:hover:bg-slate-700 rounded-lg border border-neutral-300 dark:border-slate-700"
                          >
                            <ExternalLink className="w-3 h-3" />
                            Amazon.{marketplace.toLowerCase()}
                          </a>

                          {onSaveToWatchlist && (
                            <button
                              onClick={() => onSaveToWatchlist(item)}
                              className={`flex items-center gap-1 px-2.5 py-1 text-[11px] font-black rounded-lg border transition-all ${
                                isSaved 
                                  ? 'bg-amber-300 text-neutral-950 border-neutral-900 dark:border-slate-700'
                                  : 'bg-white dark:bg-slate-800 text-neutral-800 dark:text-slate-200 border-neutral-400 dark:border-slate-700 hover:bg-neutral-100 dark:hover:bg-slate-700'
                              }`}
                            >
                              <Bookmark className={`w-3 h-3 ${isSaved ? 'fill-neutral-950' : ''}`} />
                              {isSaved ? 'Saved' : 'Save'}
                            </button>
                          )}
                        </div>
                      </div>

                    </div>
                  );
                })
              )}
            </div>

          </div>
        </div>

      </div>

      {/* 5. Competitor Title Inspector Modal */}
      {selectedResult && (
        <div className="fixed inset-0 z-50 bg-neutral-950/80 backdrop-blur-sm dark:bg-black/85 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl shadow-[8px_8px_0px_0px_rgba(0,0,0,1)] dark:shadow-none max-w-3xl w-full overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-150">
            
            {/* Modal Header */}
            <div className="p-6 bg-neutral-900 dark:bg-slate-950 text-white flex items-center justify-between border-b-2 border-neutral-900 dark:border-slate-800 shrink-0">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 block mb-1">
                  Amazon Product Relevancy Audit
                </span>
                <h3 className="text-lg font-black text-white flex items-center gap-2">
                  <span>"{selectedResult.keyword}"</span>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-amber-400 text-neutral-950 font-black">
                    {selectedResult.notInTitlePercent}% Relevancy Gap
                  </span>
                </h3>
              </div>
              <button
                onClick={() => setSelectedResult(null)}
                className="w-8 h-8 rounded-full bg-neutral-800 dark:bg-slate-800 hover:bg-neutral-700 text-white flex items-center justify-center font-bold text-sm cursor-pointer min-h-[44px] min-w-[44px]"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4 flex-1 overflow-y-auto [-webkit-overflow-scrolling:touch] bg-neutral-50 dark:bg-slate-950">
              
              {/* Mock Fallback Indicator Banner */}
              {selectedResult.isMockFallback && (
                <div className="p-3 bg-amber-100 dark:bg-amber-950/60 border-2 border-amber-400 dark:border-amber-800 rounded-2xl flex items-center gap-2 text-xs font-bold text-amber-950 dark:text-amber-200">
                  <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span><strong>Demo Fixture (Mock Fallback):</strong> Displaying sample product titles because live Amazon SERP probe was not executed or is unavailable.</span>
                </div>
              )}

              {/* Production Blueprint & Sourcing Output Card */}
              {selectedResult.productionBlueprint && (
                <div className="p-4 bg-amber-50 border-2 border-neutral-900 rounded-2xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase tracking-wider text-amber-950 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-700" />
                      Production Blueprint &amp; Landed Sourcing Spec
                    </span>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-400 text-neutral-950 border border-neutral-900">
                      {selectedResult.productionBlueprint.landedEconomics.netMarginPct}% Net Margin Target
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                    <div className="p-2.5 bg-white rounded-xl border border-neutral-300">
                      <span className="text-[10px] font-black uppercase text-neutral-500 block mb-1">Competitor Defect Analysis</span>
                      <p className="font-semibold text-neutral-900 leading-relaxed">
                        {selectedResult.productionBlueprint.defectSummary}
                      </p>
                    </div>

                    <div className="p-2.5 bg-white rounded-xl border border-neutral-300">
                      <span className="text-[10px] font-black uppercase text-neutral-500 block mb-1">Physical Format Pivot</span>
                      <p className="font-semibold text-neutral-900 leading-relaxed">
                        {selectedResult.productionBlueprint.physicalPivot}
                      </p>
                    </div>
                  </div>

                  {/* Economics Grid */}
                  <div className="grid grid-cols-4 gap-2 text-[11px]">
                    <div className="p-2 bg-white rounded-xl border border-neutral-200">
                      <span className="text-neutral-500 font-bold block text-[10px] uppercase">Retail ASP</span>
                      <strong className="text-neutral-900 text-xs font-black">${selectedResult.productionBlueprint.landedEconomics.retailAsp.toFixed(2)}</strong>
                    </div>
                    <div className="p-2 bg-white rounded-xl border border-neutral-200">
                      <span className="text-neutral-500 font-bold block text-[10px] uppercase">Landed COGS</span>
                      <strong className="text-neutral-900 text-xs font-black">${selectedResult.productionBlueprint.landedEconomics.landedCogs.toFixed(2)}</strong>
                    </div>
                    <div className="p-2 bg-white rounded-xl border border-neutral-200">
                      <span className="text-neutral-500 font-bold block text-[10px] uppercase">FBA + Referral</span>
                      <strong className="text-neutral-900 text-xs font-black">${(selectedResult.productionBlueprint.landedEconomics.fbaFee + selectedResult.productionBlueprint.landedEconomics.referralFee).toFixed(2)}</strong>
                    </div>
                    <div className="p-2 bg-white rounded-xl border border-neutral-200">
                      <span className="text-neutral-500 font-bold block text-[10px] uppercase">4th Entrant Base</span>
                      <strong className="text-purple-900 text-xs font-black">{selectedResult.productionBlueprint.fourthEntrantBaselineUnits || 175} units/mo</strong>
                    </div>
                  </div>

                  {/* 3-Sentence Alibaba RFQ Script */}
                  <div className="p-2.5 bg-neutral-900 text-neutral-100 rounded-xl space-y-1">
                    <span className="text-[10px] font-black uppercase text-amber-400 block">3-Sentence Alibaba Sourcing RFQ Script</span>
                    <p className="font-mono text-[11px] leading-relaxed select-all">
                      {selectedResult.productionBlueprint.alibabaRfqScript}
                    </p>
                  </div>

                  {/* 5 Safe Backend Search Terms */}
                  <div className="space-y-1">
                    <span className="text-[10px] font-black uppercase text-neutral-700 block">5 Compliant Backend Search Tokens (&lt;= 249 bytes)</span>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedResult.productionBlueprint.backendSearchTerms.map((term, i) => (
                        <span key={i} className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-white border border-neutral-300 text-neutral-800">
                          {term}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* Helium 10 & ABA Evidence Card */}
              {selectedResult.searchVolumeEvidence && (
                <div className="p-4 bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-2xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-black uppercase tracking-wider text-neutral-900 dark:text-white flex items-center gap-1.5">
                      <TrendingUp className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                      Helium 10 &amp; Amazon Brand Analytics (ABA) Demand Model
                    </span>
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-purple-100 text-purple-900 border border-purple-300 dark:bg-purple-950/50 dark:text-purple-300 dark:border-purple-800">
                      {selectedResult.searchVolumeEvidence.sfrTier}
                    </span>
                  </div>

                  <div className="text-xs text-neutral-700 dark:text-slate-300 font-medium">
                    {selectedResult.searchVolumeEvidence.basis}
                  </div>

                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2 pt-2 border-t border-neutral-200 dark:border-slate-800 text-[11px]">
                    <div className="p-2 bg-neutral-50 dark:bg-slate-950 rounded-xl border border-neutral-200 dark:border-slate-800">
                      <span className="text-neutral-500 dark:text-slate-400 font-semibold block text-[10px] uppercase">Estimated SFR Rank</span>
                      <strong className="text-purple-900 dark:text-purple-300 text-xs font-black">
                        #{selectedResult.searchVolumeEvidence.estimatedSFR.toLocaleString()}
                      </strong>
                    </div>
                    <div className="p-2 bg-neutral-50 dark:bg-slate-950 rounded-xl border border-neutral-200 dark:border-slate-800">
                      <span className="text-neutral-500 dark:text-slate-400 font-semibold block text-[10px] uppercase">Monthly Searches</span>
                      <strong className="text-neutral-900 dark:text-white text-xs font-black">
                        {selectedResult.estimatedMonthlySearches.toLocaleString()}/mo
                      </strong>
                    </div>
                    <div className="p-2 bg-neutral-50 dark:bg-slate-950 rounded-xl border border-neutral-200 dark:border-slate-800">
                      <span className="text-neutral-500 dark:text-slate-400 font-semibold block text-[10px] uppercase">Top 3 Click Share</span>
                      <strong className="text-blue-900 dark:text-blue-300 text-xs font-black">
                        ~{selectedResult.searchVolumeEvidence.top3ClickShareEst}% of Clicks
                      </strong>
                    </div>
                    <div className="p-2 bg-neutral-50 dark:bg-slate-950 rounded-xl border border-neutral-200 dark:border-slate-800">
                      <span className="text-neutral-500 dark:text-slate-400 font-semibold block text-[10px] uppercase">Linguistic Validity</span>
                      <strong className="text-emerald-900 dark:text-emerald-300 text-xs font-black">
                        {selectedResult.searchVolumeEvidence.linguisticValidity}/100 Valid
                      </strong>
                    </div>
                  </div>
                </div>
              )}

              {/* Competitor Listing Titles Breakdown */}
              <div className="space-y-2">
                <h4 className="text-xs font-black uppercase tracking-wider text-neutral-900 dark:text-white">
                  First Page Search Results ({selectedResult.analyzedProductsCount} Sampled Products)
                </h4>
                <div className="space-y-2">
                  {selectedResult.sampleTitles.map((p, idx) => {
                    const matchRes = classifyTitleMatchTier(p.title, selectedResult.keyword);
                    const matchedStemsSet = new Set(matchRes.matchedStems);
                    const titleWords = p.title.split(/(\s+)/);

                    return (
                      <div
                        key={idx}
                        className={`p-3 rounded-xl border-2 flex items-start justify-between gap-3 text-xs ${
                          matchRes.tier === 1 || matchRes.tier === 2
                            ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800'
                            : matchRes.tier === 3
                            ? 'bg-amber-50/70 dark:bg-amber-950/40 border-amber-400/80 dark:border-amber-800 shadow-[1px_1px_0px_0px_rgba(217,119,6,0.3)] dark:shadow-none'
                            : 'bg-white dark:bg-slate-900 border-neutral-300 dark:border-slate-800'
                        }`}
                      >
                        <div className="space-y-1.5 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-neutral-200 dark:bg-slate-800 text-neutral-800 dark:text-slate-300">
                              #{idx + 1}
                            </span>
                            <span className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-full border ${
                              matchRes.tier === 1
                                ? 'bg-emerald-300 text-emerald-950 border-emerald-500'
                                : matchRes.tier === 2
                                ? 'bg-blue-200 text-blue-950 border-blue-400'
                                : matchRes.tier === 3
                                ? 'bg-amber-300 text-amber-950 border-amber-500'
                                : 'bg-rose-200 text-rose-950 border-rose-400'
                            }`}>
                              {matchRes.matchType} (Weight: {matchRes.matchWeight})
                            </span>
                            {p.sponsored && (
                              <span className="text-[9px] font-bold uppercase px-1.5 py-0.2 rounded bg-neutral-100 dark:bg-slate-800 text-neutral-500 dark:text-slate-400">
                                Sponsored
                              </span>
                            )}
                          </div>

                          <p className="font-semibold text-neutral-900 dark:text-slate-100 text-xs leading-relaxed">
                            {titleWords.map((part, pIdx) => {
                              if (!part.trim()) return part;
                              const wordClean = part.toLowerCase().replace(/[^a-z0-9]/g, "");
                              const wordStem = wordClean ? stemWord(wordClean) : "";
                              const isMatch = wordStem && matchedStemsSet.has(wordStem);

                              return isMatch ? (
                                <mark
                                  key={pIdx}
                                  className="bg-emerald-200 text-emerald-950 dark:bg-emerald-900/80 dark:text-emerald-100 px-1 py-0.5 rounded font-black border-b-2 border-emerald-500"
                                >
                                  {part}
                                </mark>
                              ) : (
                                <span key={pIdx}>{part}</span>
                              );
                            })}
                          </p>

                          <div className="flex items-center gap-1 flex-wrap pt-0.5 text-[10px]">
                            <span className="font-bold text-neutral-500 dark:text-slate-400">Tokens:</span>
                            {matchRes.matchedStems.map((s, sIdx) => (
                              <span key={`m-${sIdx}`} className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 font-bold">
                                ✓ {s}
                              </span>
                            ))}
                            {matchRes.missingStems.map((s, sIdx) => (
                              <span key={`x-${sIdx}`} className="px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950 text-rose-900 dark:text-rose-300 border border-rose-300 dark:border-rose-800 font-bold">
                                ✗ {s}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="text-right shrink-0 text-xs">
                          <strong className="block font-black text-neutral-900 dark:text-white">${p.price.toFixed(2)}</strong>
                          <span className="text-[10px] text-neutral-500 dark:text-slate-400 font-medium">★ {p.rating} ({p.reviewCount})</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-white dark:bg-slate-900 border-t-2 border-neutral-900 dark:border-slate-800 flex items-center justify-between shrink-0">
              <a
                href={`https://www.amazon.${marketplace.toLowerCase() === 'us' ? 'com' : marketplace.toLowerCase()}/s?k=${encodeURIComponent(selectedResult.keyword)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 px-4 py-2 bg-neutral-100 dark:bg-slate-800 hover:bg-neutral-200 dark:hover:bg-slate-700 text-neutral-900 dark:text-slate-100 font-bold text-xs rounded-xl border border-neutral-400 dark:border-slate-700 min-h-[44px]"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Live Search on Amazon.{marketplace.toLowerCase()}
              </a>

              <button
                onClick={() => setSelectedResult(null)}
                className="px-5 py-2 bg-neutral-900 dark:bg-slate-800 text-white font-black text-xs uppercase rounded-xl border border-neutral-900 dark:border-slate-700 min-h-[44px]"
              >
                Close Inspector
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};
