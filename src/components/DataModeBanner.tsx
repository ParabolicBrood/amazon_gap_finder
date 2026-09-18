import React from 'react';
import { Database, AlertTriangle, CheckCircle2, ShieldCheck, Info } from 'lucide-react';
import { DataSourceClassification } from '../types/provenance.types';
import { getSourceDisplayLabel } from '../services/provenanceEngine';

interface DataModeBannerProps {
  classification: DataSourceClassification;
  sourceName?: string;
  retrievedTimestamp?: number;
  marketplace?: string;
  isObserved?: boolean;
  onImportClick?: () => void;
  className?: string;
}

export const DataModeBanner: React.FC<DataModeBannerProps> = ({
  classification,
  sourceName,
  retrievedTimestamp,
  marketplace = 'US',
  isObserved,
  onImportClick,
  className = ''
}) => {
  const label = getSourceDisplayLabel(classification);
  const isDemo = classification === 'demo-fixture';
  const isModeled = classification === 'modeled-heuristic' || classification === 'manual-assumption';
  const isImported = classification === 'user-imported';

  let bannerStyle = 'bg-slate-900 border-slate-700 text-slate-200';
  let badgeStyle = 'bg-slate-800 text-slate-300 border-slate-600';
  let Icon = Database;

  if (isDemo) {
    bannerStyle = 'bg-amber-950/80 border-amber-600/60 text-amber-100';
    badgeStyle = 'bg-amber-900/90 text-amber-200 border-amber-500/50';
    Icon = AlertTriangle;
  } else if (isModeled) {
    bannerStyle = 'bg-blue-950/80 border-blue-600/60 text-blue-100';
    badgeStyle = 'bg-blue-900/90 text-blue-200 border-blue-500/50';
    Icon = Info;
  } else if (isImported || isObserved) {
    bannerStyle = 'bg-emerald-950/80 border-emerald-600/60 text-emerald-100';
    badgeStyle = 'bg-emerald-900/90 text-emerald-200 border-emerald-500/50';
    Icon = ShieldCheck;
  }

  const dateStr = retrievedTimestamp
    ? new Date(retrievedTimestamp).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
    : undefined;

  return (
    <div className={`flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-lg border text-xs sm:text-sm font-medium shadow-sm transition-all ${bannerStyle} ${className}`}>
      <div className="flex items-center gap-2.5 min-w-0">
        <Icon className="w-4 h-4 shrink-0" />
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className={`font-semibold tracking-wide uppercase text-[11px] px-2 py-0.5 rounded border ${badgeStyle}`}>
            {label}
          </span>
          <span className="truncate">
            {sourceName ? `Source: ${sourceName}` : 'Marketplace Data Feed'}
          </span>
          <span className="text-slate-400 font-normal">|</span>
          <span className="text-slate-300 font-normal">Marketplace: {marketplace}</span>
          {dateStr && (
            <>
              <span className="text-slate-400 font-normal">|</span>
              <span className="text-slate-300 font-normal">Observed: {dateStr}</span>
            </>
          )}
        </div>
      </div>

      {isDemo && onImportClick && (
        <button
          type="button"
          onClick={onImportClick}
          aria-label="Import real data feed"
          className="shrink-0 text-xs px-3 py-1 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold rounded shadow transition-all flex items-center gap-1.5 focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none"
        >
          <CheckCircle2 className="w-3.5 h-3.5" />
          Import Real Data
        </button>
      )}
    </div>
  );
};
