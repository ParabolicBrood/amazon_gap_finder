import React from 'react';
import { DataSourceClassification } from '../types/provenance.types';
import { getEvidenceCategoryLabel } from '../services/provenanceEngine';

interface EvidenceBadgeProps {
  classification: DataSourceClassification;
  isObserved?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

export const EvidenceBadge: React.FC<EvidenceBadgeProps> = ({
  classification,
  isObserved,
  size = 'sm',
  className = ''
}) => {
  const { label, badgeColor } = getEvidenceCategoryLabel(classification, isObserved);
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-[11px]' : 'px-2.5 py-1 text-xs';

  return (
    <span className={`inline-flex items-center font-medium rounded border ${sizeClasses} ${badgeColor} ${className}`}>
      {label}
    </span>
  );
};
