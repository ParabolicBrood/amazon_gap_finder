import React from 'react';
import { DataSourceClassification } from '../types/provenance.types';
import { getEvidenceCategoryLabel } from '../services/provenanceEngine';

export interface EvidenceBadgeProps {
  classification?: DataSourceClassification;
  type?: string;
  isObserved?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

export const EvidenceBadge: React.FC<EvidenceBadgeProps> = ({
  classification,
  type,
  isObserved,
  size = 'sm',
  className = ''
}) => {
  const effectiveClassification = classification || (type === 'verified' ? 'OBSERVED_AMAZON_SERP' : 'MODELED_ZIPFIAN_ESTIMATE');
  const { label, badgeColor } = getEvidenceCategoryLabel(effectiveClassification, isObserved ?? (type === 'verified'));
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';

  return (
    <span className={`inline-flex items-center font-medium rounded border ${sizeClasses} ${badgeColor} ${className}`}>
      {label}
    </span>
  );
};
