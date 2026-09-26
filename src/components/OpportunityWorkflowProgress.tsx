import React from 'react';
import { Compass, ShieldCheck, Calculator, CheckSquare, Flag, Activity } from 'lucide-react';

export type OpportunityStage = 'Discover' | 'Evidence' | 'Economics' | 'Validate' | 'Decide' | 'Monitor';

interface OpportunityWorkflowProgressProps {
  currentStage: OpportunityStage;
  onStageSelect?: (stage: OpportunityStage) => void;
  className?: string;
}

const STAGES: { stage: OpportunityStage; label: string; icon: React.FC<{ className?: string }> }[] = [
  { stage: 'Discover', label: 'Discover', icon: Compass },
  { stage: 'Evidence', label: 'Evidence', icon: ShieldCheck },
  { stage: 'Economics', label: 'Economics', icon: Calculator },
  { stage: 'Validate', label: 'Validate', icon: CheckSquare },
  { stage: 'Decide', label: 'Decide', icon: Flag },
  { stage: 'Monitor', label: 'Monitor', icon: Activity }
];

export const OpportunityWorkflowProgress: React.FC<OpportunityWorkflowProgressProps> = ({
  currentStage,
  onStageSelect,
  className = ''
}) => {
  const currentIndex = STAGES.findIndex(s => s.stage === currentStage);

  return (
    <div
      role="region"
      aria-label="Opportunity workflow stage navigation"
      className={`w-full overflow-x-auto py-2 ${className}`}
    >
      <div className="flex items-center justify-between min-w-[600px] border-b border-slate-800 pb-3">
        {STAGES.map((s, idx) => {
          const Icon = s.icon;
          const isCurrent = idx === currentIndex;
          const isCompleted = idx < currentIndex;

          let stepClass = 'text-slate-500 hover:text-slate-400';
          let circleClass = 'bg-slate-900 border-slate-700 text-slate-500';

          if (isCurrent) {
            stepClass = 'text-amber-400 font-semibold';
            circleClass = 'bg-amber-500 text-slate-950 border-amber-400 font-bold shadow-md shadow-amber-500/20';
          } else if (isCompleted) {
            stepClass = 'text-emerald-400';
            circleClass = 'bg-emerald-950 text-emerald-400 border-emerald-500/50';
          }

          return (
            <React.Fragment key={s.stage}>
              <button
                type="button"
                onClick={() => onStageSelect?.(s.stage)}
                disabled={!onStageSelect}
                aria-label={`Select ${s.label} workflow stage${isCurrent ? ' (Current stage)' : ''}`}
                aria-current={isCurrent ? 'step' : undefined}
                className={`flex items-center gap-2 transition-all px-1.5 py-1 rounded-lg focus-visible:ring-2 focus-visible:ring-amber-400 focus-visible:outline-none ${stepClass} ${onStageSelect ? 'cursor-pointer' : 'cursor-default'}`}
              >
                <div className={`w-7 h-7 rounded-full border flex items-center justify-center text-xs shrink-0 ${circleClass}`}>
                  <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                </div>
                <span className="text-xs tracking-wide">{s.label}</span>
              </button>
              {idx < STAGES.length - 1 && (
                <div className={`flex-1 h-0.5 mx-2 ${idx < currentIndex ? 'bg-emerald-500/50' : 'bg-slate-800'}`} />
              )}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};
