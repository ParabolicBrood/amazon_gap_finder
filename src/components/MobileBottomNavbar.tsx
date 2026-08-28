import React from "react";
import { 
  Compass, 
  Search,
  Bot,
  Bookmark,
  Sparkles,
  BarChart3,
  Crosshair,
  Calculator,
  Settings
} from "lucide-react";
import { ActiveTab } from "../types";

interface MobileBottomNavbarProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  watchlistCount: number;
  openAIGapScanner: () => void;
}

export const MobileBottomNavbar: React.FC<MobileBottomNavbarProps> = ({
  activeTab,
  setActiveTab,
  watchlistCount,
  openAIGapScanner,
}) => {
  return (
    <nav 
      id="mobile-bottom-navbar" 
      aria-label="Mobile Navigation"
      className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-white dark:bg-slate-900 text-slate-900 dark:text-white border-t-2 border-slate-200 dark:border-slate-800 px-2 py-1.5 shadow-[0_-4px_12px_rgba(0,0,0,0.1)] dark:shadow-[0_-4px_12px_rgba(0,0,0,0.5)] flex items-center justify-around"
    >
      {/* 1. Blue Ocean Relevancy Gap */}
      <button
        id="mobile-tab-blue-ocean"
        aria-label="Blue Ocean Finder"
        onClick={() => setActiveTab('relevancy-gap')}
        className={`flex flex-col items-center justify-center min-h-[44px] min-w-[48px] px-2 py-1 rounded-xl focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none transition-all ${
          activeTab === 'relevancy-gap'
            ? 'bg-amber-400 text-neutral-950 font-black border-2 border-neutral-950 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)]'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-bold'
        }`}
      >
        <Search className="w-5 h-5 stroke-[2.5]" />
        <span className="text-[9px] mt-0.5 tracking-tight">Gaps</span>
      </button>

      {/* 2. Auto-Pilot Hunter */}
      <button
        id="mobile-tab-autopilot"
        aria-label="Auto-Pilot Hunter"
        onClick={() => setActiveTab('autopilot-hunter')}
        className={`flex flex-col items-center justify-center min-h-[44px] min-w-[48px] px-2 py-1 rounded-xl focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none transition-all ${
          activeTab === 'autopilot-hunter'
            ? 'bg-amber-400 text-neutral-950 font-black border-2 border-neutral-950 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)]'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-bold'
        }`}
      >
        <Bot className="w-5 h-5 stroke-[2.5]" />
        <span className="text-[9px] mt-0.5 tracking-tight">Auto-Pilot</span>
      </button>

      {/* 3. AI Scanner CTA (Prominent Center Button) */}
      <button
        id="mobile-ai-scanner-btn"
        onClick={openAIGapScanner}
        aria-label="Open AI Niche Scanner"
        className="flex flex-col items-center justify-center min-h-[44px] min-w-[52px] px-2.5 py-1 rounded-2xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-black border-2 border-neutral-950 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:scale-95 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none transition-all -translate-y-1"
      >
        <Sparkles className="w-5 h-5 text-neutral-950 fill-neutral-950" />
        <span className="text-[9px] font-black tracking-tight">AI Scan</span>
      </button>

      {/* 4. Watchlist */}
      <button
        id="mobile-tab-watchlist"
        aria-label="Watchlist"
        onClick={() => setActiveTab('watchlist')}
        className={`relative flex flex-col items-center justify-center min-h-[44px] min-w-[48px] px-2 py-1 rounded-xl focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none transition-all ${
          activeTab === 'watchlist'
            ? 'bg-amber-400 text-neutral-950 font-black border-2 border-neutral-950 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)]'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-bold'
        }`}
      >
        <div className="relative">
          <Bookmark className="w-5 h-5 stroke-[2.5]" />
          {watchlistCount > 0 && (
            <span className="absolute -top-1.5 -right-2 w-4 h-4 rounded-full bg-amber-400 text-neutral-950 border border-neutral-900 text-[9px] font-black flex items-center justify-center">
              {watchlistCount}
            </span>
          )}
        </div>
        <span className="text-[9px] mt-0.5 tracking-tight">Saved</span>
      </button>

      {/* 5. Explorer / More */}
      <button
        id="mobile-tab-explorer"
        aria-label="Niche Dossiers"
        onClick={() => setActiveTab('explorer')}
        className={`flex flex-col items-center justify-center min-h-[44px] min-w-[48px] px-2 py-1 rounded-xl focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none transition-all ${
          activeTab === 'explorer'
            ? 'bg-amber-400 text-neutral-950 font-black border-2 border-neutral-950 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)]'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-bold'
        }`}
      >
        <Compass className="w-5 h-5 stroke-[2.5]" />
        <span className="text-[9px] mt-0.5 tracking-tight">Dossiers</span>
      </button>

      {/* 6. Settings */}
      <button
        id="mobile-tab-settings"
        aria-label="Settings"
        onClick={() => setActiveTab('settings')}
        className={`flex flex-col items-center justify-center min-h-[44px] min-w-[44px] px-1.5 py-1 rounded-xl focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none transition-all ${
          activeTab === 'settings'
            ? 'bg-amber-400 text-neutral-950 font-black border-2 border-neutral-950 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)]'
            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-bold'
        }`}
      >
        <Settings className="w-5 h-5 stroke-[2.5]" />
        <span className="text-[9px] mt-0.5 tracking-tight">Config</span>
      </button>
    </nav>
  );
};
