import React, { useEffect, useState, useCallback } from 'react';
import { Zap, ShieldCheck, ArrowUpRight } from 'lucide-react';

interface UsageProgressProps {
  onUpgradeClick?: () => void;
}

export const UsageProgress: React.FC<UsageProgressProps> = ({ onUpgradeClick }) => {
  const [scansUsed, setScansUsed] = useState<number>(1);
  const [dailyLimit, setDailyLimit] = useState<number>(15);
  const [isPro, setIsPro] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);

  const fetchCredits = useCallback(() => {
    try {
      const storedCredits = localStorage.getItem('amz_scan_credits_used');
      if (storedCredits !== null) {
        setScansUsed(parseInt(storedCredits, 10) || 1);
      }
      const storedLimit = localStorage.getItem('amz_scan_daily_limit');
      if (storedLimit !== null) {
        setDailyLimit(parseInt(storedLimit, 10) || 15);
      }
      const storedPro = localStorage.getItem('amz_is_pro');
      if (storedPro === 'true') {
        setIsPro(true);
      }
    } catch {
      // fallback
    }
  }, []);

  useEffect(() => {
    fetchCredits();

    const handleScanCompleted = () => {
      fetchCredits();
    };

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key && e.key.startsWith('amz_')) {
        fetchCredits();
      }
    };

    window.addEventListener('scan_completed', handleScanCompleted);
    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener('scan_completed', handleScanCompleted);
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [fetchCredits]);

  const remaining = isPro ? 999 : Math.max(0, dailyLimit - scansUsed);
  const percentage = isPro ? 100 : Math.min(100, Math.round((scansUsed / dailyLimit) * 100));

  return (
    <div className="hidden lg:flex items-center gap-3 bg-white dark:bg-slate-900 px-3.5 py-1.5 rounded-2xl border-2 border-neutral-900 dark:border-slate-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none shrink-0">
      <div className="flex items-center gap-2">
        <div className={`w-6 h-6 rounded-lg flex items-center justify-center font-black ${isPro ? 'bg-purple-600 text-white' : 'bg-amber-400 text-neutral-950'} border border-neutral-900 dark:border-slate-700`}>
          {isPro ? <ShieldCheck className="w-3.5 h-3.5" /> : <Zap className="w-3.5 h-3.5 fill-current" />}
        </div>
        <div className="text-left">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-black text-neutral-900 dark:text-slate-100">
              {isPro ? 'Pro Unlimited' : `${remaining}/${dailyLimit} Scans`}
            </span>
            {!isPro && (
              <span className="text-[9px] uppercase font-bold text-neutral-500 dark:text-slate-400">Today</span>
            )}
          </div>
          {!isPro && (
            <div
              role="progressbar"
              aria-label="Daily scan quota used"
              aria-valuenow={scansUsed}
              aria-valuemin={0}
              aria-valuemax={dailyLimit}
              aria-valuetext={`${remaining} of ${dailyLimit} scans remaining`}
              className="w-24 h-1.5 bg-neutral-100 dark:bg-slate-800 rounded-full overflow-hidden border border-neutral-300 dark:border-slate-700 mt-0.5"
            >
              <div 
                className="h-full bg-amber-500 rounded-full transition-all duration-300"
                style={{ width: `${percentage}%` }}
              />
            </div>
          )}
        </div>
      </div>

      {!isPro && (
        <button
          onClick={onUpgradeClick || (() => alert("Redirecting to Stripe Checkout ($29.99/mo)..."))}
          aria-label="Upgrade to Pro for unlimited scans"
          className="flex items-center gap-1 px-2.5 py-1 bg-purple-600 hover:bg-purple-500 text-white rounded-xl text-[10px] font-black uppercase tracking-tight border border-neutral-900 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] transition-all active:translate-x-0.5 active:translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
          title="Upgrade to Pro for unlimited protected proxy scans"
        >
          <span>Upgrade</span>
          <ArrowUpRight className="w-3 h-3" />
        </button>
      )}
    </div>
  );
};
