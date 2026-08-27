import React from 'react';
import { ConfidenceTier } from '../types/provenance.types';

interface ConfidenceBadgeProps {
  score?: number;
  tier?: ConfidenceTier;
  size?: 'sm' | 'md';
  className?: string;
}

export const ConfidenceBadge: React.FC<ConfidenceBadgeProps> = ({
  score,
  tier = 'Medium',
  size = 'sm',
  className = ''
}) => {
  let computedTier = tier;
  if (score !== undefined) {
    if (score >= 80) computedTier = 'High';
    else if (score < 50) computedTier = 'Low';
    else computedTier = 'Medium';
  }

  let colorClasses = 'bg-amber-100 text-amber-950 border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800';
  if (computedTier === 'High') {
    colorClasses = 'bg-emerald-100 text-emerald-950 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800';
  } else if (computedTier === 'Low') {
    colorClasses = 'bg-rose-100 text-rose-950 border-rose-300 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800';
  }

  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';

  return (
    <span className={`inline-flex items-center gap-1 font-medium rounded border ${sizeClasses} ${colorClasses} ${className}`}>
      <span>{computedTier} Confidence</span>
      {score !== undefined && <span className="opacity-75">({Math.round(score)}%)</span>}
    </span>
  );
};
