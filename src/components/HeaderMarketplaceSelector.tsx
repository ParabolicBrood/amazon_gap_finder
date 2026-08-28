// src/components/HeaderMarketplaceSelector.tsx
import React from 'react';
import { Globe } from 'lucide-react';
import { getMarketplaceConfig } from '../services/unitEconomicsEngine';

export interface HeaderMarketplaceSelectorProps {
  marketplace: string;
  setMarketplace: (m: string) => void;
  className?: string;
}

export const MARKETPLACE_OPTIONS = [
  { code: 'US', name: 'Amazon US (.com)', flag: '🇺🇸', currency: 'USD ($)', domain: 'amazon.com' },
  { code: 'UK', name: 'Amazon UK (.co.uk)', flag: '🇬🇧', currency: 'GBP (£)', domain: 'amazon.co.uk' },
  { code: 'DE', name: 'Amazon DE (.de)', flag: '🇩🇪', currency: 'EUR (€)', domain: 'amazon.de' },
  { code: 'CA', name: 'Amazon CA (.ca)', flag: '🇨🇦', currency: 'CAD ($)', domain: 'amazon.ca' },
];

export const HeaderMarketplaceSelector: React.FC<HeaderMarketplaceSelectorProps> = ({
  marketplace,
  setMarketplace,
  className = '',
}) => {
  const currentConfig = getMarketplaceConfig(marketplace);
  const selectedOption = MARKETPLACE_OPTIONS.find(o => o.code === currentConfig.marketplace) || MARKETPLACE_OPTIONS[0];

  return (
    <div className={`flex items-center gap-1.5 text-xs text-neutral-800 dark:text-slate-200 bg-white dark:bg-slate-900 px-2.5 py-1 rounded-full border-2 border-neutral-900 dark:border-slate-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none shrink-0 ${className}`}>
      <Globe className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
      <span className="font-black text-neutral-600 dark:text-slate-400 text-[9px] uppercase tracking-wider">MKT:</span>
      <select
        id="marketplace-select"
        value={marketplace}
        onChange={(e) => setMarketplace(e.target.value)}
        aria-label="Select Amazon Marketplace"
        className="bg-transparent font-black text-neutral-900 dark:text-slate-100 uppercase focus:outline-none cursor-pointer text-xs"
      >
        {MARKETPLACE_OPTIONS.map((opt) => (
          <option key={opt.code} value={opt.code} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">
            {opt.flag} {opt.code} ({opt.currency})
          </option>
        ))}
      </select>
    </div>
  );
};
