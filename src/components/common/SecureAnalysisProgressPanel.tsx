import React, { useState, useEffect } from "react";
import { ShieldCheck, Loader2, CheckCircle2, AlertCircle, RefreshCw } from "lucide-react";

export interface AnalysisStage {
  id: string;
  label: string;
}

const DEFAULT_STAGES: AnalysisStage[] = [
  { id: "initiation", label: "Connecting to secure proxy infrastructure..." },
  { id: "retrieving", label: "Retrieving live marketplace data securely..." },
  { id: "analyzing", label: "Analyzing Page 1 competitors & title relevancy..." },
  { id: "demand", label: "Calculating true demand signals & ABA volume..." },
  { id: "economics", label: "Running unit economics & risk models..." },
];

interface SecureAnalysisProgressPanelProps {
  isAnalyzing: boolean;
  isComplete: boolean;
  error?: string | null;
  onRefresh?: () => void;
  stages?: AnalysisStage[];
  completedCount?: number;
  totalCount?: number;
  children?: React.ReactNode;
}

export const SecureAnalysisProgressPanel: React.FC<SecureAnalysisProgressPanelProps> = ({
  isAnalyzing,
  isComplete,
  error,
  onRefresh,
  stages = DEFAULT_STAGES,
  completedCount = 0,
  totalCount = 0,
  children,
}) => {
  const [currentStageIndex, setCurrentStageIndex] = useState(0);
  const [secondsElapsed, setSecondsElapsed] = useState(0);
  const [completedTimestamp, setCompletedTimestamp] = useState<string | null>(null);

  // Dynamic progress & stage updates
  useEffect(() => {
    let timer: NodeJS.Timeout;
    let stageTimer: NodeJS.Timeout;

    if (isAnalyzing) {
      setSecondsElapsed(0);
      setCurrentStageIndex(0);
      setCompletedTimestamp(null);

      timer = setInterval(() => {
        setSecondsElapsed((prev) => prev + 1);
      }, 1000);

      stageTimer = setInterval(() => {
        setCurrentStageIndex((prev) => (prev < stages.length - 1 ? prev + 1 : prev));
      }, 1800);
    } else if (isComplete && !completedTimestamp) {
      setCompletedTimestamp(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }

    return () => {
      clearInterval(timer);
      clearInterval(stageTimer);
    };
  }, [isAnalyzing, isComplete, stages.length]);

  const estSecondsRemaining = Math.max(0, 10 - secondsElapsed);
  const isLongRunning = secondsElapsed > 12;

  // Percentage calculation
  let progressPct = 0;
  if (isComplete) {
    progressPct = 100;
  } else if (isAnalyzing) {
    if (totalCount > 0) {
      progressPct = Math.min(95, Math.round((completedCount / totalCount) * 100));
    } else {
      progressPct = Math.min(92, Math.round(((currentStageIndex + 1) / stages.length) * 90));
    }
  }

  return (
    <div className="w-full bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 sm:p-7 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-5 transition-all duration-300">
      {/* Transparency & Security Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-emerald-50 dark:bg-emerald-950/40 border-2 border-neutral-900 dark:border-emerald-800 rounded-2xl shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
        <div className="flex items-start sm:items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-emerald-400 text-neutral-950 flex items-center justify-center font-black shrink-0 border border-neutral-900 dark:border-emerald-700">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <span className="text-xs font-black uppercase text-emerald-950 dark:text-emerald-300 block tracking-wide">
              Protected Account &amp; Residential IP Shield Active
            </span>
            <p className="text-[11px] text-emerald-900 dark:text-emerald-400 font-semibold leading-tight mt-0.5">
              All Amazon data is fetched through our protected, rotating infrastructure. Your IP address and Amazon account are never used or exposed during analysis.
            </p>
          </div>
        </div>
      </div>

      {/* Initiation & Data Collection Progress State */}
      {isAnalyzing && (
        <div className="space-y-4 animate-fade-in">
          <div className="flex items-center justify-between text-xs font-black uppercase tracking-tight text-neutral-900 dark:text-slate-100">
            <div className="flex items-center gap-2">
              <Loader2 className="w-4 h-4 text-amber-500 animate-spin shrink-0" />
              <span>{stages[currentStageIndex]?.label || "Starting secure analysis..."}</span>
            </div>
            <span className="text-neutral-600 dark:text-slate-400 font-mono">
              {isLongRunning ? (
                <span className="text-amber-700 dark:text-amber-400 font-bold">Still working securely... ({secondsElapsed}s)</span>
              ) : (
                <span>~{estSecondsRemaining}s remaining</span>
              )}
            </span>
          </div>

          {/* Animated Progress Bar */}
          <div className="w-full h-3.5 bg-neutral-100 dark:bg-slate-950 rounded-full border-2 border-neutral-900 dark:border-slate-800 overflow-hidden relative shadow-[inset_1px_1px_2px_rgba(0,0,0,0.1)]">
            <div
              className="h-full bg-gradient-to-r from-amber-400 via-amber-300 to-emerald-400 border-r-2 border-neutral-900 transition-all duration-500 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {/* Stage Step Indicators */}
          <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-1">
            {stages.map((stage, idx) => {
              const isDone = idx < currentStageIndex || isComplete;
              const isCurrent = idx === currentStageIndex && !isComplete;
              return (
                <div
                  key={stage.id}
                  className={`p-2 rounded-xl border text-[10px] font-bold transition-all ${
                    isDone
                      ? "bg-emerald-100 dark:bg-emerald-950/60 border-neutral-900 dark:border-emerald-800 text-emerald-950 dark:text-emerald-300"
                      : isCurrent
                      ? "bg-amber-200 dark:bg-amber-900/60 border-neutral-900 dark:border-amber-700 text-neutral-950 dark:text-amber-200 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] dark:shadow-none"
                      : "bg-neutral-50 dark:bg-slate-950 border-neutral-200 dark:border-slate-800 text-neutral-400 dark:text-slate-500"
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    {isDone ? (
                      <CheckCircle2 className="w-3 h-3 text-emerald-700 dark:text-emerald-400 shrink-0" />
                    ) : isCurrent ? (
                      <Loader2 className="w-3 h-3 text-neutral-950 dark:text-amber-300 animate-spin shrink-0" />
                    ) : (
                      <span className="w-3 h-3 rounded-full bg-neutral-200 dark:bg-slate-800 text-[8px] flex items-center justify-center font-black">
                        {idx + 1}
                      </span>
                    )}
                    <span className="truncate">{stage.label.split(" ")[0]} {stage.label.split(" ")[1]}</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Error state fallback */}
      {error && !isAnalyzing && (
        <div className="p-4 bg-rose-50 dark:bg-rose-950/40 border-2 border-neutral-900 dark:border-rose-800 rounded-2xl text-xs space-y-2 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
          <div className="flex items-center gap-2 text-rose-950 dark:text-rose-300 font-black uppercase">
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
            <span>Analysis Disrupted</span>
          </div>
          <p className="text-neutral-800 dark:text-slate-300 font-medium leading-relaxed">{error}</p>
          {onRefresh && (
            <button
              onClick={onRefresh}
              className="px-3.5 py-1.5 bg-neutral-900 dark:bg-slate-800 text-white rounded-xl font-black uppercase text-[10px] flex items-center gap-1.5 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] dark:shadow-none hover:bg-neutral-800 dark:hover:bg-slate-700 transition-colors"
            >
              <RefreshCw className="w-3 h-3 text-amber-400" />
              <span>Retry via Protected Infrastructure</span>
            </button>
          )}
        </div>
      )}

      {/* Completion & Progressive Reveal Children */}
      {isComplete && !isAnalyzing && (
        <div className="space-y-4 animate-fade-in-up">
          <div className="flex items-center justify-between pb-3 border-b-2 border-neutral-200">
            <div className="flex items-center gap-2">
              <div className="w-6 h-6 rounded-full bg-emerald-400 text-neutral-950 flex items-center justify-center border border-neutral-900 font-black text-xs shadow-[1px_1px_0px_0px_rgba(0,0,0,1)]">
                ✓
              </div>
              <span className="text-xs font-black uppercase tracking-tight text-neutral-900">
                Analysis Complete
              </span>
              {completedTimestamp && (
                <span className="text-[11px] font-bold text-neutral-500">
                  at {completedTimestamp}
                </span>
              )}
            </div>

            {onRefresh && (
              <button
                onClick={onRefresh}
                className="px-3 py-1.5 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-neutral-900 border-2 border-neutral-900 text-xs font-black uppercase tracking-tight shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] transition-all flex items-center gap-1.5"
              >
                <RefreshCw className="w-3.5 h-3.5 text-amber-600" />
                <span>Refresh with latest data</span>
              </button>
            )}
          </div>

          {/* Render Children (progressive section reveal) */}
          {children}
        </div>
      )}

      {/* Footer Statement */}
      <div className="text-[10px] text-neutral-500 font-semibold text-center border-t border-neutral-200 pt-3">
        All Amazon data is fetched through our protected, rotating infrastructure. Your IP address and Amazon account are never used or exposed during analysis.
      </div>
    </div>
  );
};
