import React, { useState, useEffect } from "react";
import { ShieldCheck, Activity, AlertTriangle } from "lucide-react";
import { circuitBreakerScraper, CircuitBreakerStatus } from "../services/circuitBreakerScraper";

interface DiscoveryHeaderProps {
  title?: string;
  subtitle?: string;
  marketplace?: string;
  className?: string;
}

export const DiscoveryHeader: React.FC<DiscoveryHeaderProps> = ({
  title = "Amazon Gap Discovery Engine",
  subtitle = "Real-time Amazon market intelligence & relevancy gap analysis",
  marketplace = "US",
  className = ""
}) => {
  const [networkStatus, setNetworkStatus] = useState<CircuitBreakerStatus>(
    circuitBreakerScraper.getStatus()
  );

  useEffect(() => {
    const unsubscribe = circuitBreakerScraper.subscribe(status => {
      setNetworkStatus(status);
    });

    const timer = setInterval(() => {
      setNetworkStatus(circuitBreakerScraper.getStatus());
    }, 1000);

    return () => {
      unsubscribe();
      clearInterval(timer);
    };
  }, []);

  const isHealthy = networkStatus.state === 'CLOSED' || networkStatus.state === 'HALF_OPEN';

  return (
    <div className={`p-4 sm:p-6 bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${className}`}>
      <div className="space-y-1">
        <div className="flex items-center gap-2 flex-wrap">
          <h2 className="text-lg sm:text-xl font-black tracking-tight text-neutral-950 dark:text-white">
            {title}
          </h2>
          <span className="text-[10px] uppercase font-black px-2 py-0.5 bg-indigo-100 text-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-500 rounded-full">
            Amazon.{marketplace.toLowerCase()}
          </span>
        </div>
        <p className="text-xs font-semibold text-neutral-600 dark:text-slate-400">
          {subtitle}
        </p>
      </div>

      {/* Network Health Badge */}
      <div className="flex items-center gap-2 shrink-0">
        <div
          id="network-health-badge"
          className={`flex items-center gap-2 px-3.5 py-1.5 rounded-2xl border-2 border-neutral-900 dark:border-slate-700 font-mono text-xs font-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none transition-all ${
            isHealthy
              ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-950 dark:text-emerald-300 border-emerald-600'
              : 'bg-amber-300 dark:bg-amber-950/80 text-amber-950 dark:text-amber-200 border-amber-600'
          }`}
        >
          {isHealthy ? (
            <>
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <span>🟢 Live Amazon Connection: OK</span>
            </>
          ) : (
            <>
              <span className="w-2.5 h-2.5 rounded-full bg-amber-600 animate-ping"></span>
              <span>🟡 Cooling Down (Resuming in {networkStatus.retryAfter}s)</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
export default DiscoveryHeader;
