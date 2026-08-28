import React, { useState, useEffect } from "react";
import { 
  Compass, 
  Sparkles, 
  Crosshair, 
  Calculator, 
  Bookmark, 
  Search,
  Layers,
  ArrowRight,
  ShoppingBag,
  Bot,
  BarChart3,
  TrendingUp,
  ShieldCheck,
  Bell,
  Settings,
  Sun,
  Moon
} from "lucide-react";
import { ActiveTab } from "../types";
import { UsageProgress } from "./UsageProgress";
import { getInitialTheme, toggleTheme as doToggleTheme, ThemeMode } from "../utils/theme";

interface NavbarProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  watchlistCount: number;
  openAIGapScanner: () => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  marketplace: string;
  setMarketplace: (m: string) => void;
  onUpgradeClick?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  watchlistCount,
  openAIGapScanner,
  searchQuery,
  setSearchQuery,
  marketplace,
  setMarketplace,
  onUpgradeClick,
}) => {
  const [theme, setTheme] = useState<ThemeMode>(getInitialTheme());

  useEffect(() => {
    const handleThemeChange = () => {
      const isDark = document.documentElement.classList.contains('dark');
      setTheme(isDark ? 'dark' : 'light');
    };
    window.addEventListener('theme-change', handleThemeChange);
    return () => window.removeEventListener('theme-change', handleThemeChange);
  }, []);

  const toggleTheme = () => {
    const nextTheme = doToggleTheme();
    setTheme(nextTheme);
  };

  return (
    <header className="sticky top-0 z-40 bg-slate-50/95 dark:bg-slate-900/95 backdrop-blur-md border-b-2 border-slate-200 dark:border-slate-800 py-2.5 text-slate-900 dark:text-slate-100">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex flex-wrap md:flex-nowrap items-center justify-between gap-2.5 sm:gap-4">
          
          {/* Brand Logo & Title */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button 
              id="brand-logo-btn"
              onClick={() => setActiveTab('relevancy-gap')}
              className="flex items-center gap-2 text-left group focus:outline-none"
            >
              <div className="w-9 h-9 sm:w-10 sm:h-10 bg-indigo-600 border-2 border-neutral-900 rounded-xl flex items-center justify-center text-white shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] group-hover:scale-105 transition-transform shrink-0">
                <Search className="w-4 h-4 sm:w-5 sm:h-5 stroke-[2.5]" />
              </div>
              <div>
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span className="font-black text-neutral-900 dark:text-white tracking-tight text-base sm:text-xl">AmazonGapFinder</span>
                  <span className="text-[9px] sm:text-[10px] uppercase font-black px-1.5 sm:px-2 py-0.5 bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 border-2 border-indigo-600 dark:border-indigo-500 rounded-full">
                    Bento FBA
                  </span>
                </div>
                <p className="text-[10px] sm:text-[11px] text-neutral-700 dark:text-slate-300 font-semibold tracking-wide hidden xs:block">High-Margin Niche Intelligence</p>
              </div>
            </button>
          </div>

          {/* Quick Search on Desktop */}
          <div className="flex-1 max-w-sm hidden xl:block">
            <div className="relative">
              <Search className="w-4 h-4 text-neutral-700 dark:text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="navbar-search-input"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search niches, keywords, flaws..."
                className="w-full pl-9 pr-8 py-1.5 text-xs font-bold bg-white dark:bg-slate-900 text-neutral-900 dark:text-slate-100 placeholder:text-neutral-500 dark:placeholder:text-slate-400 rounded-full border-2 border-neutral-900 dark:border-slate-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
              />
              {searchQuery && (
                <button
                  id="navbar-clear-search-btn"
                  aria-label="Clear search"
                  onClick={() => setSearchQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[9px] uppercase font-black text-neutral-700 dark:text-slate-300 hover:text-neutral-950 dark:hover:text-white bg-neutral-100 dark:bg-slate-800 px-1.5 py-0.5 rounded-full border border-neutral-300 dark:border-slate-700 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none"
                >
                  ✕
                </button>
              )}
            </div>
          </div>

          {/* Navigation Links & Action Buttons */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 overflow-x-auto py-1 max-w-full [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
            
            {/* Marketplace selector */}
            <div className="hidden sm:flex items-center gap-1 text-xs text-neutral-800 dark:text-slate-200 bg-white dark:bg-slate-900 px-2.5 py-1 rounded-full border-2 border-neutral-900 dark:border-slate-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none shrink-0">
              <span className="font-black text-neutral-600 dark:text-slate-400 text-[9px] uppercase tracking-wider">MKT:</span>
              <select
                id="marketplace-select"
                aria-label="Select Marketplace"
                value={marketplace}
                onChange={(e) => setMarketplace(e.target.value)}
                className="bg-transparent font-black text-neutral-900 dark:text-slate-100 uppercase focus:outline-none cursor-pointer text-xs focus-visible:ring-2 focus-visible:ring-indigo-500 rounded"
              >
                <option value="US" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">US</option>
                <option value="UK" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">UK</option>
                <option value="DE" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">DE</option>
                <option value="CA" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">CA</option>
              </select>
            </div>

            {/* Navigation Tabs */}
            <nav className="flex items-center gap-1 bg-neutral-200/90 dark:bg-slate-800/90 p-1 rounded-2xl border-2 border-neutral-900 dark:border-slate-700 shrink-0 overflow-x-auto [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
              <button
                id="nav-tab-relevancy"
                onClick={() => setActiveTab('relevancy-gap')}
                className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-xs font-black transition-all ${
                  activeTab === 'relevancy-gap' 
                    ? 'bg-amber-400 text-neutral-950 border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]' 
                    : 'text-neutral-700 dark:text-slate-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-slate-700 border-2 border-transparent'
                }`}
              >
                <Search className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Blue Ocean Finder</span>
                <span className="sm:hidden">Blue Ocean</span>
              </button>

              <button
                id="nav-tab-autopilot"
                onClick={() => setActiveTab('autopilot-hunter')}
                className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-xs font-black transition-all ${
                  activeTab === 'autopilot-hunter' 
                    ? 'bg-amber-400 text-neutral-950 border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]' 
                    : 'text-neutral-700 dark:text-slate-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-slate-700 border-2 border-transparent'
                }`}
              >
                <Bot className="w-3.5 h-3.5 text-purple-700 dark:text-purple-400" />
                <span className="hidden sm:inline">Auto-Pilot Hunter</span>
                <span className="sm:hidden">Auto-Pilot</span>
              </button>

              <button
                id="nav-tab-xray"
                onClick={() => setActiveTab('xray-ppc')}
                className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-xs font-black transition-all ${
                  activeTab === 'xray-ppc' 
                    ? 'bg-indigo-600 text-white border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]' 
                    : 'text-neutral-700 dark:text-slate-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-slate-700 border-2 border-transparent'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5 text-amber-300" />
                <span className="hidden sm:inline">X-Ray & PPC</span>
                <span className="sm:hidden">X-Ray</span>
              </button>

              <button
                id="nav-tab-revenue-funnel"
                onClick={() => setActiveTab('revenue-funnel')}
                className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-xs font-black transition-all ${
                  activeTab === 'revenue-funnel' 
                    ? 'bg-amber-400 text-neutral-950 border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]' 
                    : 'text-neutral-700 dark:text-slate-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-slate-700 border-2 border-transparent'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5 text-neutral-950 dark:text-amber-400" />
                <span className="hidden sm:inline">Revenue Funnel</span>
                <span className="sm:hidden">Funnel</span>
              </button>

              <button
                id="nav-tab-validation-workflow"
                onClick={() => setActiveTab('validation-workflow')}
                className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-xs font-black transition-all ${
                  activeTab === 'validation-workflow' 
                    ? 'bg-indigo-600 text-white border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]' 
                    : 'text-neutral-700 dark:text-slate-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-slate-700 border-2 border-transparent'
                }`}
              >
                <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
                <span className="hidden sm:inline">Validation Workflow</span>
                <span className="sm:hidden">Workflow</span>
              </button>

              <button
                id="nav-tab-explorer"
                onClick={() => setActiveTab('explorer')}
                className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-xs font-black transition-all ${
                  activeTab === 'explorer' 
                    ? 'bg-neutral-900 dark:bg-slate-900 text-white border-2 border-neutral-900 dark:border-slate-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]'
                    : 'text-neutral-700 dark:text-slate-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-slate-700 border-2 border-transparent'
                }`}
              >
                <Compass className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Niche Dossiers</span>
                <span className="sm:hidden">Dossiers</span>
              </button>

              <button
                id="nav-tab-auditor"
                onClick={() => setActiveTab('auditor')}
                className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-xs font-black transition-all ${
                  activeTab === 'auditor' 
                    ? 'bg-neutral-900 dark:bg-slate-900 text-white border-2 border-neutral-900 dark:border-slate-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]'
                    : 'text-neutral-700 dark:text-slate-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-slate-700 border-2 border-transparent'
                }`}
              >
                <Crosshair className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">ASIN Teardown</span>
                <span className="sm:hidden">Auditor</span>
              </button>

              <button
                id="nav-tab-calculator"
                onClick={() => setActiveTab('calculator')}
                className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-xs font-black transition-all ${
                  activeTab === 'calculator' 
                    ? 'bg-neutral-900 dark:bg-slate-900 text-white border-2 border-neutral-900 dark:border-slate-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]'
                    : 'text-neutral-700 dark:text-slate-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-slate-700 border-2 border-transparent'
                }`}
              >
                <Calculator className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">FBA Unit Econ</span>
                <span className="sm:hidden">FBA</span>
              </button>

              <button
                id="nav-tab-watchlist"
                onClick={() => setActiveTab('watchlist')}
                className={`relative flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-xs font-black transition-all ${
                  activeTab === 'watchlist' 
                    ? 'bg-neutral-900 dark:bg-slate-900 text-white border-2 border-neutral-900 dark:border-slate-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]'
                    : 'text-neutral-700 dark:text-slate-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-slate-700 border-2 border-transparent'
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Watchlist</span>
                <span className="sm:hidden">Saved</span>
                {watchlistCount > 0 && (
                  <span className="w-4 h-4 rounded-full bg-amber-400 text-neutral-950 border border-neutral-900 text-[10px] font-black flex items-center justify-center">
                    {watchlistCount}
                  </span>
                )}
              </button>

              <button
                id="nav-tab-monitoring"
                onClick={() => setActiveTab('monitoring-alerts')}
                className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-xs font-black transition-all ${
                  activeTab === 'monitoring-alerts' 
                    ? 'bg-amber-400 text-neutral-950 border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]' 
                    : 'text-neutral-700 dark:text-slate-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-slate-700 border-2 border-transparent'
                }`}
                title="Durable Monitoring & Change Detection"
              >
                <Bell className="w-3.5 h-3.5 text-indigo-700 dark:text-indigo-400" />
                <span className="hidden sm:inline">Monitoring</span>
                <span className="sm:hidden">Monitor</span>
              </button>

              <button
                id="nav-tab-settings"
                onClick={() => setActiveTab('settings')}
                className={`flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 sm:py-1.5 rounded-xl text-xs font-black transition-all ${
                  activeTab === 'settings' 
                    ? 'bg-neutral-900 dark:bg-slate-900 text-white border-2 border-neutral-900 dark:border-slate-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]'
                    : 'text-neutral-700 dark:text-slate-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-slate-700 border-2 border-transparent'
                }`}
                title="Settings & Webhooks"
              >
                <Settings className="w-3.5 h-3.5 text-amber-400" />
                <span className="hidden sm:inline">Settings</span>
              </button>
            </nav>

            {/* Theme Toggle Button */}
            <button
              id="theme-toggle-btn"
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              onClick={toggleTheme}
              className="p-2 rounded-2xl bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border-2 border-slate-900 dark:border-slate-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none transition-all cursor-pointer shrink-0"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-600" />}
            </button>

            {/* Usage Progress Widget */}
            <UsageProgress onUpgradeClick={onUpgradeClick} />

            {/* AI Scanner CTA Button */}
            <button
              id="open-ai-scanner-btn"
              onClick={openAIGapScanner}
              className="flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-2xl text-xs font-black bg-amber-400 hover:bg-amber-300 text-neutral-950 border-2 border-neutral-900 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-x-0.5 active:translate-y-0.5 transition-all shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-neutral-950" />
              <span className="hidden md:inline">AI Niche Synthesis</span>
              <span className="md:hidden">AI Scan</span>
            </button>

          </div>

        </div>
      </div>
    </header>
  );
};
