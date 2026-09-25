import React from 'react';
import { Compass, Upload, Shield, ArrowRight, X } from 'lucide-react';

interface OnboardingGuidanceBannerProps {
  onDismiss?: () => void;
  onImportClick?: () => void;
  onDiscoverClick?: () => void;
  className?: string;
}

export const OnboardingGuidanceBanner: React.FC<OnboardingGuidanceBannerProps> = ({
  onDismiss,
  onImportClick,
  onDiscoverClick,
  className = ''
}) => {
  return (
    <div
      role="region"
      aria-label="Onboarding decision framework guidance"
      className={`relative overflow-hidden bg-gradient-to-r from-slate-900 via-indigo-950/80 to-slate-900 border border-indigo-500/30 rounded-xl p-4 sm:p-5 shadow-lg ${className}`}
    >
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-3 max-w-3xl">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wider bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 rounded-full">
              Decision Framework Guidance
            </span>
            <span className="text-xs text-slate-400">Step 1 of 5</span>
          </div>

          <h3 className="text-base sm:text-lg font-bold text-slate-100 leading-snug">
            Welcome to Amazon Gap Finder — What should you do next?
          </h3>

          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            Every decision in Amazon Gap Finder is backed by transparent data provenance. Follow our proven validation journey to evaluate candidates reliably:
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5 flex items-start gap-2.5">
              <Upload className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold text-slate-200">1. Import Trusted Data</p>
                <p className="text-[11px] text-slate-400">Upload Amazon Search Term or Helium 10 exports for observed evidence.</p>
              </div>
            </div>

            <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5 flex items-start gap-2.5">
              <Compass className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold text-slate-200">2. Discover Candidates</p>
                <p className="text-[11px] text-slate-400">Run Blue Ocean search to discover title gaps and unmet market demand.</p>
              </div>
            </div>

            <div className="bg-slate-950/60 border border-slate-800 rounded-lg p-2.5 flex items-start gap-2.5">
              <Shield className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="text-xs font-semibold text-slate-200">3. Pass Validation Gates</p>
                <p className="text-[11px] text-slate-400">Inspect unit economics, supplier quotes, and IP checks before deciding.</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            {onImportClick && (
              <button
                type="button"
                onClick={onImportClick}
                aria-label="Import Custom Data for onboarding validation"
                className="px-3.5 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-medium text-xs rounded-lg shadow-md transition-all flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                Import Custom Data
              </button>
            )}
            {onDiscoverClick && (
              <button
                type="button"
                onClick={onDiscoverClick}
                aria-label="Explore Discovery Workspace for onboarding candidates"
                className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium text-xs rounded-lg border border-slate-700 transition-all flex items-center gap-1.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
              >
                <Compass className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
                Explore Discovery Workspace
                <ArrowRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            className="p-1.5 text-slate-400 hover:text-slate-200 rounded-lg hover:bg-slate-800/60 transition-colors shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
            aria-label="Dismiss onboarding guidance"
            title="Dismiss onboarding guidance"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
};
