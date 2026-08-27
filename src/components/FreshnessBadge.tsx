import React from 'react';
import { Clock } from 'lucide-react';

interface FreshnessBadgeProps {
  timestamp: number;
  expiryTimestamp?: number;
  className?: string;
}

export const FreshnessBadge: React.FC<FreshnessBadgeProps> = ({
  timestamp,
  expiryTimestamp,
  className = ''
}) => {
  const now = Date.now();
  const ageInDays = Math.floor((now - timestamp) / (1000 * 60 * 60 * 24));
  const isStale = expiryTimestamp ? now > expiryTimestamp : ageInDays > 30;

  const dateStr = new Date(timestamp).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric'
  });

  const badgeColor = isStale
    ? 'bg-amber-100 text-amber-950 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800'
    : 'bg-slate-100 text-slate-800 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700';

  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] font-medium rounded border ${badgeColor} ${className}`}>
      <Clock className="w-3 h-3 text-slate-500 dark:text-slate-400" />
      <span>{dateStr}</span>
      {isStale && <span className="text-amber-800 dark:text-amber-400 font-semibold">(Stale)</span>}
    </span>
  );
};
