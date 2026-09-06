import React, { useState, useEffect } from "react";
import {
  Menu,
  ChevronLeft,
  ChevronRight,
  Search,
  Bot,
  BarChart3,
  TrendingUp,
  ShieldCheck,
  Compass,
  Crosshair,
  Calculator,
  Bookmark,
  Bell,
  Settings,
  Sparkles,
  Download,
  Share2,
  ChevronDown,
  Sun,
  Moon
} from "lucide-react";
import { ActiveTab } from "../types";
import { FreshnessBadge } from "./FreshnessBadge";
import { UsageProgress } from "./UsageProgress";
import { getInitialTheme, toggleTheme as doToggleTheme, ThemeMode } from "../utils/theme";

interface SidebarShellProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  watchlistCount: number;
  openAIGapScanner: () => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  marketplace: string;
  setMarketplace: (m: string) => void;
  onExportData?: () => void;
  children: React.ReactNode;
}

export const SidebarShell: React.FC<SidebarShellProps> = ({
  activeTab,
  setActiveTab,
  watchlistCount,
  openAIGapScanner,
  searchQuery,
  setSearchQuery,
  marketplace,
  setMarketplace,
  onExportData,
  children,
}) => {
  const [isSidebarExpanded, setIsSidebarExpanded] = useState<boolean>(true);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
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

  // Tab labels map for breadcrumb rendering
  const tabNamesMap: Record<ActiveTab, string> = {
    'relevancy-gap': 'Blue Ocean Finder',
    'autopilot-hunter': 'Auto-Pilot Hunter',
    'xray-ppc': 'X-Ray & PPC Inspector',
    'revenue-funnel': 'Revenue & PPC Funnel',
    'validation-workflow': 'Validation Workflow',
    'explorer': 'Niche Dossiers',
    'auditor': 'ASIN Teardown Auditor',
    'calculator': 'FBA Unit Economics',
    'watchlist': 'Saved Watchlist',
    'monitoring-alerts': 'Durable Monitoring',
    'settings': 'Settings & Integrations',
  };

  const navItems = [
    { id: 'relevancy-gap' as ActiveTab, label: 'Blue Ocean Finder', icon: Search, color: 'text-amber-400' },
    { id: 'autopilot-hunter' as ActiveTab, label: 'Auto-Pilot Hunter', icon: Bot, color: 'text-purple-400' },
    { id: 'xray-ppc' as ActiveTab, label: 'X-Ray & PPC', icon: BarChart3, color: 'text-amber-300' },
    { id: 'revenue-funnel' as ActiveTab, label: 'Revenue Funnel', icon: TrendingUp, color: 'text-emerald-400' },
    { id: 'validation-workflow' as ActiveTab, label: 'Validation Workflow', icon: ShieldCheck, color: 'text-blue-400' },
    { id: 'explorer' as ActiveTab, label: 'Niche Dossiers', icon: Compass, color: 'text-indigo-400' },
    { id: 'auditor' as ActiveTab, label: 'ASIN Teardown', icon: Crosshair, color: 'text-rose-400' },
    { id: 'calculator' as ActiveTab, label: 'FBA Unit Econ', icon: Calculator, color: 'text-emerald-400' },
    { id: 'watchlist' as ActiveTab, label: 'Watchlist', icon: Bookmark, color: 'text-amber-400', badge: watchlistCount },
    { id: 'monitoring-alerts' as ActiveTab, label: 'Monitoring', icon: Bell, color: 'text-indigo-400' },
    { id: 'settings' as ActiveTab, label: 'Settings', icon: Settings, color: 'text-slate-400' },
  ];

  return (
    <div className="h-screen max-h-screen w-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col font-sans antialiased transition-colors overflow-hidden">

      {/* Retractable / Glassmorphism Top Navigation Bar Header */}
      <header className="shrink-0 z-40 backdrop-blur-md bg-white/80 dark:bg-slate-900/80 border-b border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white transition-all">
        <div className="max-w-full mx-auto px-3 sm:px-6 py-2.5 flex items-center justify-between gap-3">

          {/* Left section: Sidebar Toggle & Brand / Breadcrumbs */}
          <div className="flex items-center gap-3 min-w-0">
            {/* Desktop Sidebar Toggle Pin Button */}
            <button
              id="sidebar-toggle-pin-btn"
              onClick={() => setIsSidebarExpanded((prev) => !prev)}
              aria-label={isSidebarExpanded ? "Collapse sidebar" : "Expand sidebar"}
              aria-expanded={isSidebarExpanded}
              className="hidden md:flex w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white items-center justify-center border border-slate-300 dark:border-slate-700 transition-colors shrink-0 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none"
              title={isSidebarExpanded ? "Retract Sidebar" : "Expand Sidebar"}
            >
              <Menu className="w-4 h-4" />
            </button>

            {/* Mobile Sidebar Hamburger Button */}
            <button
              id="mobile-sidebar-toggle-btn"
              onClick={() => setIsMobileSidebarOpen(true)}
              aria-label="Open mobile menu"
              aria-expanded={isMobileSidebarOpen}
              aria-controls="mobile-navigation-drawer"
              className="md:hidden w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white flex items-center justify-center border border-slate-300 dark:border-slate-700 transition-colors shrink-0 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none"
            >
              <Menu className="w-4 h-4" />
            </button>

            {/* Logo */}
            <button
              onClick={() => setActiveTab('relevancy-gap')}
              className="flex items-center gap-2 group focus:outline-none shrink-0"
            >
              <div className="w-9 h-9 bg-indigo-600 border border-indigo-400/30 rounded-xl flex items-center justify-center text-white shadow-lg group-hover:scale-105 transition-transform">
                <Search className="w-4 h-4 stroke-[2.5]" />
              </div>
              <span className="font-black text-slate-900 dark:text-white tracking-tight text-base sm:text-lg hidden xs:block">
                Amazon<span className="text-amber-500 dark:text-amber-400">GapFinder</span>
              </span>
            </button>

            {/* Contextual Breadcrumbs (e.g. Discovery > Niche Analysis > Target) */}
            <div className="hidden lg:flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-medium border-l border-slate-300 dark:border-slate-800 pl-3">
              <span>Discovery</span>
              <ChevronRight className="w-3 h-3 text-slate-400 dark:text-slate-600" />
              <span className="text-slate-800 dark:text-slate-300 font-bold">{tabNamesMap[activeTab]}</span>
            </div>
          </div>

          {/* Quick Search Input */}
          <div className="flex-1 max-w-xs hidden md:block">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search gap keywords..."
                className="w-full pl-8 pr-3 py-1.5 text-xs font-semibold bg-white dark:bg-slate-950/80 text-slate-900 dark:text-slate-200 placeholder:text-slate-400 dark:placeholder:text-slate-500 rounded-xl border border-slate-300 dark:border-slate-800 focus:outline-none focus:border-indigo-500 transition-colors"
              />
            </div>
          </div>

          {/* Right section: Freshness Badge, Marketplace Selector, Export & AI Trigger */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Live Data Freshness Badge */}
            <div className="hidden sm:block">
              <FreshnessBadge timestamp={Date.now()} />
            </div>

            {/* Usage Progress Quota Widget */}
            <UsageProgress />

            {/* Marketplace selector */}
            <div className="flex items-center gap-1 text-xs text-slate-800 dark:text-slate-300 bg-white dark:bg-slate-950 px-2.5 py-1 rounded-xl border border-slate-300 dark:border-slate-800">
              <span className="font-bold text-slate-500 text-[10px]">MKT:</span>
              <select
                value={marketplace}
                onChange={(e) => setMarketplace(e.target.value)}
                aria-label="Select marketplace"
                className="bg-transparent font-bold text-slate-900 dark:text-white uppercase focus:outline-none cursor-pointer text-xs"
              >
                <option value="US" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">US</option>
                <option value="UK" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">UK</option>
                <option value="DE" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">DE</option>
                <option value="CA" className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">CA</option>
              </select>
            </div>

            {/* Theme Toggle Button */}
            <button
              id="sidebar-theme-toggle-btn"
              onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="p-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 text-xs font-bold transition-colors focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none"
              title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-indigo-600" />}
            </button>

            {/* Quick-action Export Tools Button */}
            <button
              onClick={onExportData || (() => alert("Exporting Executive Decision Dossier..."))}
              className="hidden sm:flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-300 dark:border-slate-700 text-xs font-bold transition-colors"
              title="Export Report"
            >
              <Download className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
              <span className="hidden xl:inline">Export</span>
            </button>

            {/* AI Niche Synthesis Trigger */}
            <button
              onClick={openAIGapScanner}
              className="px-3 py-1.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs uppercase tracking-wide border border-amber-500 flex items-center gap-1.5 transition-all active:scale-95 shadow-md"
            >
              <Sparkles className="w-3.5 h-3.5 text-slate-950" />
              <span className="hidden sm:inline">AI Gap Scan</span>
            </button>
          </div>

        </div>
      </header>

      {/* Main Container with Collapsible Left Navigation Sidebar */}
      <div className="flex-1 min-h-0 flex overflow-hidden">

        {/* Left Navigation Sidebar Drawer (Desktop) */}
        <aside
          className={`hidden md:flex flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 transition-all duration-300 ease-in-out z-30 shrink-0 h-full ${
            isSidebarExpanded ? "w-64" : "w-16"
          }`}
        >
          {/* Sidebar Nav Items */}
          <div className="flex-1 py-4 px-2 space-y-1 overflow-y-auto">
            {navItems.map((item) => {
              const IconComponent = item.icon;
              const isActive = activeTab === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold transition-all group relative ${
                    isActive
                      ? "bg-indigo-600/20 text-indigo-700 dark:text-indigo-300 border border-indigo-500/40"
                      : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800/60 border border-transparent"
                  }`}
                  title={!isSidebarExpanded ? item.label : undefined}
                >
                  <IconComponent className={`w-4 h-4 shrink-0 ${item.color}`} />

                  {isSidebarExpanded && (
                    <span className="truncate flex-1 text-left">{item.label}</span>
                  )}

                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                        isSidebarExpanded ? "" : "absolute top-1 right-1"
                      } bg-amber-400 text-slate-950`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Sidebar Footer Collapse Toggle Control */}
          <div className="p-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
            {isSidebarExpanded && (
              <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500">v2.4 Executive</span>
            )}
            <button
              onClick={() => setIsSidebarExpanded((prev) => !prev)}
              aria-label={isSidebarExpanded ? "Collapse sidebar" : "Expand sidebar"}
              aria-expanded={isSidebarExpanded}
              className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center justify-center transition-colors mx-auto focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none"
            >
              {isSidebarExpanded ? (
                <ChevronLeft className="w-4 h-4" />
              ) : (
                <ChevronRight className="w-4 h-4" />
              )}
            </button>
          </div>
        </aside>

        {/* Mobile Slide-over Sidebar Drawer Overlay */}
        {isMobileSidebarOpen && (
          <div
            id="mobile-navigation-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
            className="fixed inset-0 z-50 md:hidden flex"
          >
            <div
              className="fixed inset-0 bg-neutral-950/80 backdrop-blur-sm dark:bg-black/85"
              onClick={() => setIsMobileSidebarOpen(false)}
            />
            <div className="relative w-64 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 h-full flex flex-col p-4 space-y-3 z-10 animate-in slide-in-from-left">
              <div className="flex items-center justify-between pb-3 border-b border-slate-200 dark:border-slate-800">
                <span className="font-black text-slate-900 dark:text-white text-base">Navigation</span>
                <button
                  onClick={() => setIsMobileSidebarOpen(false)}
                  aria-label="Close navigation menu"
                  className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 flex items-center justify-center text-xs focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:outline-none"
                >
                  ✕
                </button>
              </div>

              <div className="flex-1 space-y-1 overflow-y-auto">
                {navItems.map((item) => {
                  const IconComponent = item.icon;
                  const isActive = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        setActiveTab(item.id);
                        setIsMobileSidebarOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-xs font-bold ${
                        isActive
                          ? "bg-indigo-600 text-white"
                          : "text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                      }`}
                    >
                      <IconComponent className={`w-4 h-4 ${item.color}`} />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* View Content Slot */}
        <main className="flex-1 min-h-0 overflow-y-auto">
          {children}
        </main>

      </div>

    </div>
  );
};
