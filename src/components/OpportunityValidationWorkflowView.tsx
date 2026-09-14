// src/components/OpportunityValidationWorkflowView.tsx
import React, { useState } from "react";
import { 
  ShieldCheck, 
  CheckCircle2, 
  AlertTriangle, 
  XCircle, 
  Clock, 
  User, 
  FileText, 
  ExternalLink, 
  Download, 
  Copy, 
  Check, 
  Lock, 
  Unlock,
  ChevronDown,
  ChevronUp,
  Award,
  Layers,
  ArrowRight,
  Info
} from "lucide-react";
import { 
  validationWorkflowEngine, 
  OpportunityValidationWorkflow, 
  ValidationStageRecord, 
  ValidationStageId,
  FinalDecision,
  StageStatus
} from "../services/validationWorkflowEngine";
import { evaluatePathBRegulatoryGate } from "../services/pathBRegulatoryFilter";
import { sanitizeEvidenceLink } from "../utils/urlSanitizer";

interface OpportunityValidationWorkflowViewProps {
  nicheId?: string;
  nicheTitle?: string;
  opportunityScore?: number;
  onClose?: () => void;
}

export const OpportunityValidationWorkflowView: React.FC<OpportunityValidationWorkflowViewProps> = ({
  nicheId = 'sample-niche-1',
  nicheTitle = 'Silicone Puck Screen Holder',
  opportunityScore = 84,
  onClose
}) => {
  const [workflow, setWorkflow] = useState<OpportunityValidationWorkflow>(() => 
    validationWorkflowEngine.getWorkflow(nicheId, nicheTitle, opportunityScore)
  );

  const [expandedStageId, setExpandedStageId] = useState<ValidationStageId | null>('trademark_compliance');
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);
  const [decisionNoteInput, setDecisionNoteInput] = useState(workflow.decisionNote || '');
  const [actionError, setActionError] = useState<string | null>(null);

  const regGateResult = evaluatePathBRegulatoryGate(workflow.nicheTitle);

  const handleStatusChange = (stageId: ValidationStageId, newStatus: StageStatus) => {
    const updated = validationWorkflowEngine.updateStage(nicheId, stageId, { status: newStatus });
    setWorkflow({ ...updated });
    setActionError(null);
  };

  const handleFieldChange = (stageId: ValidationStageId, field: 'owner' | 'note', value: string) => {
    const updated = validationWorkflowEngine.updateStage(nicheId, stageId, { [field]: value });
    setWorkflow({ ...updated });
  };


  const handleAddEvidenceLink = (stageId: ValidationStageId, link: string) => {
    const sanitized = sanitizeEvidenceLink(link);
    if (!sanitized) {
      setActionError("Invalid or restricted URL protocol. Only HTTP/HTTPS links are permitted.");
      return;
    }
    setActionError(null);
    const stage = workflow.stages[stageId];
    const newLinks = [...stage.evidenceLinks, sanitized];
    const updated = validationWorkflowEngine.updateStage(nicheId, stageId, { evidenceLinks: newLinks });
    setWorkflow({ ...updated });
  };

  const handleRemoveEvidenceLink = (stageId: ValidationStageId, index: number) => {
    const stage = workflow.stages[stageId];
    const newLinks = stage.evidenceLinks.filter((_, i) => i !== index);
    const updated = validationWorkflowEngine.updateStage(nicheId, stageId, { evidenceLinks: newLinks });
    setWorkflow({ ...updated });
  };

  const handleDecisionChange = (newDecision: FinalDecision) => {
    const result = validationWorkflowEngine.setFinalDecision(nicheId, newDecision, decisionNoteInput);
    setWorkflow({ ...result.workflow });
    setActionError(result.error || null);
  };

  const handleExportMarkdown = () => {
    const md = validationWorkflowEngine.generateMarkdownSummary(workflow);
    const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `opportunity-validation-${nicheId}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyMarkdown = () => {
    const md = validationWorkflowEngine.generateMarkdownSummary(workflow);
    navigator.clipboard.writeText(md);
    setCopiedMarkdown(true);
    setTimeout(() => setCopiedMarkdown(false), 2500);
  };

  const getStatusBadge = (status: StageStatus) => {
    switch (status) {
      case 'approved':
        return <span className="px-2.5 py-1 bg-emerald-100 text-emerald-900 border border-emerald-300 rounded-full text-[11px] font-black flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" /> Approved</span>;
      case 'blocked':
        return <span className="px-2.5 py-1 bg-rose-100 text-rose-900 border border-rose-300 rounded-full text-[11px] font-black flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5 text-rose-700" /> Blocked</span>;
      case 'rejected':
        return <span className="px-2.5 py-1 bg-neutral-200 text-neutral-800 border border-neutral-400 rounded-full text-[11px] font-black flex items-center gap-1"><XCircle className="w-3.5 h-3.5 text-neutral-600" /> Rejected</span>;
      case 'in_progress':
        return <span className="px-2.5 py-1 bg-amber-100 text-amber-900 border border-amber-300 rounded-full text-[11px] font-black flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-amber-700" /> In Review</span>;
      default:
        return <span className="px-2.5 py-1 bg-neutral-100 text-neutral-600 border border-neutral-300 rounded-full text-[11px] font-black flex items-center gap-1">Unreviewed</span>;
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-12">
      
      {/* Header Banner */}
      <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 sm:p-8 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-start gap-4">
          <div className="w-14 h-14 rounded-2xl bg-indigo-600 text-white flex items-center justify-center font-black shrink-0 border-2 border-neutral-900 dark:border-slate-800 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
            <ShieldCheck className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="text-xl sm:text-2xl font-black text-neutral-900 dark:text-white tracking-tight">
                Opportunity Validation Workflow
              </h2>
              <span className="text-xs font-black px-3 py-1 bg-amber-400 text-neutral-950 rounded-xl border-2 border-neutral-900 dark:border-slate-800 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none">
                Score: {workflow.opportunityScore} / 100
              </span>
            </div>
            <p className="text-xs sm:text-sm text-neutral-600 dark:text-slate-400 mt-1 font-medium">
              Disciplined go/no-decision 6-step gateway for <strong className="text-neutral-900 dark:text-white">{workflow.nicheTitle}</strong>. High opportunity scores cannot bypass compliance/IP or negative-economics gates.
            </p>
          </div>
        </div>

        {/* Export & Close Actions */}
        <div className="flex items-center gap-2 flex-wrap shrink-0">
          <button
            onClick={handleCopyMarkdown}
            className="px-3 py-2 rounded-xl bg-neutral-100 dark:bg-slate-800 hover:bg-neutral-200 dark:hover:bg-slate-700 text-neutral-900 dark:text-slate-100 text-xs font-black uppercase border-2 border-neutral-900 dark:border-slate-700 flex items-center gap-1.5 transition-colors shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none min-h-[44px]"
          >
            {copiedMarkdown ? <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedMarkdown ? 'Copied Summary!' : 'Copy Summary'}</span>
          </button>

          <button
            onClick={handleExportMarkdown}
            className="px-3 py-2 rounded-xl bg-neutral-900 dark:bg-slate-800 hover:bg-neutral-800 text-white text-xs font-black uppercase border-2 border-neutral-900 dark:border-slate-700 flex items-center gap-1.5 transition-colors shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none min-h-[44px]"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Report</span>
          </button>
        </div>
      </div>

      {/* Prominent Compliance Warning Badge if Triggered */}
      {regGateResult.isPurged && (
        <div className="p-5 rounded-3xl border-2 border-neutral-900 dark:border-slate-800 bg-amber-50 dark:bg-amber-950/50 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none flex flex-col sm:flex-row items-start gap-4">
          <div className="w-10 h-10 rounded-xl bg-amber-400 text-neutral-950 flex items-center justify-center shrink-0 border-2 border-neutral-900 font-black">
            <AlertTriangle className="w-5 h-5 text-neutral-950" />
          </div>
          <div className="space-y-1 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-black text-amber-950 dark:text-amber-200 uppercase tracking-wider text-xs">
                ⚠️ Regulatory &amp; Compliance Warning Triggered
              </span>
              <span className="px-2 py-0.5 bg-amber-200 text-amber-950 font-extrabold rounded-lg border border-amber-400 text-[10px]">
                {regGateResult.classification}
              </span>
            </div>
            <p className="font-bold text-amber-900 dark:text-amber-300">
              {regGateResult.purgeReason}
            </p>
            {regGateResult.remediationGuidance && (
              <div className="p-2.5 bg-white dark:bg-slate-900 rounded-xl border border-amber-300 dark:border-amber-800 text-neutral-900 dark:text-slate-100 font-semibold mt-2 flex items-start gap-2">
                <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-black uppercase text-[10px] text-amber-700 dark:text-amber-400 block">Actionable Remediation Guidance:</span>
                  <p className="text-xs">{regGateResult.remediationGuidance}</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Prominent Blockers & Gatekeeper Status Alert */}
      <div className={`p-5 rounded-3xl border-2 border-neutral-900 dark:border-slate-800 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none flex flex-col md:flex-row items-start md:items-center justify-between gap-4 ${
        workflow.isGatekeeperPassed ? 'bg-emerald-50 dark:bg-emerald-950/40' : 'bg-rose-50 dark:bg-rose-950/40'
      }`}>
        <div className="flex items-start gap-3">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border-2 border-neutral-900 dark:border-slate-800 ${
            workflow.isGatekeeperPassed ? 'bg-emerald-400 text-emerald-950' : 'bg-rose-400 text-rose-950'
          }`}>
            {workflow.isGatekeeperPassed ? <Unlock className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
          </div>
          <div>
            <div className="text-sm font-black text-neutral-900 dark:text-white uppercase">
              {workflow.isGatekeeperPassed ? 'Gatekeeper Status: PASSED (All Critical Gates Approved)' : 'Gatekeeper Status: BLOCKED / PENDING CRITICAL GATES'}
            </div>
            {workflow.blockerSummary.length > 0 ? (
              <ul className="text-xs text-rose-900 dark:text-rose-300 mt-1 space-y-1 list-disc list-inside font-medium">
                {workflow.blockerSummary.map((b, idx) => (
                  <li key={idx}>{b}</li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-emerald-800 dark:text-emerald-300 mt-0.5 font-medium">
                All 6 validation steps and compliance/IP checks are clear for launch authorization.
              </p>
            )}
          </div>
        </div>

        {actionError && (
          <div className="p-3 bg-rose-200 dark:bg-rose-950 border-2 border-rose-900 dark:border-rose-800 rounded-2xl text-xs font-bold text-rose-950 dark:text-rose-200 max-w-md">
            ⚠️ {actionError}
          </div>
        )}
      </div>

      {/* Main Grid: 8-Stage Checklist (Left) & Final Decision Control (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left Column: 6 Validation Steps Checklist */}
        <div className="lg:col-span-8 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-black uppercase tracking-wider text-neutral-900 dark:text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              6-Step Validation Workflow Checklist
            </h3>
            <span className="text-xs font-bold text-neutral-500 dark:text-slate-400">
              {(Object.values(workflow.stages) as ValidationStageRecord[]).filter(s => s.status === 'approved').length} / 6 Approved
            </span>
          </div>

          <div className="space-y-3">
            {(Object.values(workflow.stages) as ValidationStageRecord[]).map((stage) => {
              const isExpanded = expandedStageId === stage.stageId;

              return (
                <div 
                  key={stage.stageId}
                  className={`bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none transition-all overflow-hidden ${
                    stage.status === 'blocked' ? 'border-l-8 border-l-rose-500' : stage.status === 'approved' ? 'border-l-8 border-l-emerald-500' : ''
                  }`}
                >
                  {/* Stage Card Header */}
                  <div 
                    onClick={() => setExpandedStageId(isExpanded ? null : stage.stageId)}
                    className="p-5 flex items-center justify-between cursor-pointer hover:bg-neutral-50/80 dark:hover:bg-slate-800/80 transition-colors"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs border-2 border-neutral-900 dark:border-slate-700 ${
                        stage.status === 'approved' ? 'bg-emerald-400 text-emerald-950' : stage.status === 'blocked' ? 'bg-rose-400 text-rose-950' : 'bg-neutral-100 dark:bg-slate-800 text-neutral-900 dark:text-slate-100'
                      }`}>
                        {stage.stageId === 'demand' ? '1' : stage.stageId === 'serp_competitor' ? '2' : stage.stageId === 'unit_economics' ? '3' : stage.stageId === 'review_defect' ? '4' : stage.stageId === 'supplier_moq' ? '5' : '6'}
                      </div>
                      <div>
                        <h4 className="text-sm font-black text-neutral-900 dark:text-white">{stage.title}</h4>
                        <p className="text-xs text-neutral-600 dark:text-slate-400 line-clamp-1">{stage.description}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      {getStatusBadge(stage.status)}
                      {isExpanded ? <ChevronUp className="w-5 h-5 text-neutral-700 dark:text-slate-300" /> : <ChevronDown className="w-5 h-5 text-neutral-700 dark:text-slate-300" />}
                    </div>
                  </div>

                  {/* Expanded Stage Details & Controls */}
                  {isExpanded && (
                    <div className="px-6 pb-6 pt-2 border-t-2 border-neutral-900 dark:border-slate-800 bg-neutral-50/50 dark:bg-slate-950/50 space-y-4">
                      <p className="text-xs text-neutral-700 dark:text-slate-300 leading-relaxed font-medium">
                        {stage.description}
                      </p>

                      {/* Legal / Professional Advice Disclaimer if present */}
                      {stage.legalDisclaimer && (
                        <div className="p-3 bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-300 dark:border-amber-800 rounded-2xl flex items-start gap-2 text-xs text-amber-950 dark:text-amber-300">
                          <Info className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                          <p className="font-medium italic leading-relaxed">{stage.legalDisclaimer}</p>
                        </div>
                      )}

                      {/* Status Selector & Owner */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label className="block text-[11px] font-black uppercase text-neutral-700 dark:text-slate-300 mb-1">Stage Status</label>
                          <select
                            value={stage.status}
                            onChange={(e) => handleStatusChange(stage.stageId, e.target.value as StageStatus)}
                            className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100 min-h-[44px]"
                          >
                            <option value="unreviewed">⏳ Unreviewed</option>
                            <option value="in_progress">🔄 In Review</option>
                            <option value="approved">✅ Approved</option>
                            <option value="blocked">🛑 Blocked / Risk</option>
                            <option value="rejected">❌ Rejected</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-black uppercase text-neutral-700 dark:text-slate-300 mb-1">Owner / Lead</label>
                          <input
                            type="text"
                            value={stage.owner}
                            onChange={(e) => handleFieldChange(stage.stageId, 'owner', e.target.value)}
                            placeholder="e.g. Sarah (Legal) or Alex (Sourcing)"
                            className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-bold text-neutral-900 dark:text-slate-100 min-h-[44px]"
                          />
                        </div>
                      </div>

                      {/* Notes / Findings */}
                      <div>
                        <label className="block text-[11px] font-black uppercase text-neutral-700 dark:text-slate-300 mb-1">Review Notes &amp; Findings</label>
                        <textarea
                          rows={3}
                          value={stage.note}
                          onChange={(e) => handleFieldChange(stage.stageId, 'note', e.target.value)}
                          placeholder="Record findings, search query results, supplier quote details, or compliance test certificates..."
                          className="w-full px-3 py-2 text-xs bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-medium text-neutral-900 dark:text-slate-100"
                        />
                      </div>

                      {/* Evidence Links / Attachments */}
                      <div className="space-y-2">
                        <label className="block text-[11px] font-black uppercase text-neutral-700 dark:text-slate-300">Evidence Links &amp; Attachments</label>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            id={`evidence-input-${stage.stageId}`}
                            placeholder="Paste USPTO trademark link, Alibaba quote URL, or lab test PDF..."
                            className="flex-1 px-3 py-2 text-xs bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 text-neutral-900 dark:text-slate-100 rounded-xl font-medium min-h-[44px]"
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                const input = e.target as HTMLInputElement;
                                handleAddEvidenceLink(stage.stageId, input.value);
                                input.value = '';
                              }
                            }}
                          />
                          <button
                            onClick={() => {
                              const input = document.getElementById(`evidence-input-${stage.stageId}`) as HTMLInputElement;
                              if (input) {
                                handleAddEvidenceLink(stage.stageId, input.value);
                                input.value = '';
                              }
                            }}
                            className="px-3 py-2 bg-neutral-900 dark:bg-slate-800 text-white text-xs font-black uppercase rounded-xl border-2 border-neutral-900 dark:border-slate-700 hover:bg-neutral-800 dark:hover:bg-slate-700 min-h-[44px]"
                          >
                            Add Link
                          </button>
                        </div>

                        {stage.evidenceLinks.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {stage.evidenceLinks.map((link, idx) => (
                              <div key={idx} className="flex items-center gap-1 px-2.5 py-1 bg-white border border-neutral-300 rounded-xl text-xs font-bold text-neutral-800">
                                <a href={link} target="_blank" rel="noopener noreferrer" className="hover:underline flex items-center gap-1 text-indigo-600">
                                  <ExternalLink className="w-3 h-3" />
                                  <span className="max-w-[200px] truncate">{link}</span>
                                </a>
                                <button
                                  onClick={() => handleRemoveEvidenceLink(stage.stageId, idx)}
                                  className="text-neutral-400 hover:text-rose-600 font-bold ml-1"
                                >
                                  &times;
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Audit History Log */}
                      {stage.auditHistory.length > 0 && (
                        <div className="pt-3 border-t border-neutral-200 space-y-1.5">
                          <span className="text-[10px] font-black uppercase text-neutral-500 block">Audit Trail &amp; History</span>
                          <div className="max-h-28 overflow-y-auto space-y-1 text-[11px] text-neutral-600 bg-white p-2.5 rounded-xl border border-neutral-200">
                            {stage.auditHistory.map((audit, idx) => (
                              <div key={idx} className="flex items-center justify-between gap-2 border-b border-neutral-100 pb-1 last:border-none">
                                <div>
                                  <strong className="text-neutral-900">{audit.author}</strong>: {audit.action}
                                </div>
                                <span className="text-[10px] text-neutral-400 shrink-0">{new Date(audit.timestamp).toLocaleTimeString()}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Column: Final Decision Control */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-white dark:bg-slate-900 border-2 border-neutral-900 dark:border-slate-800 rounded-3xl p-6 sm:p-7 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] dark:shadow-none space-y-5 sticky top-6">
            
            <div className="flex items-center justify-between pb-3 border-b-2 border-neutral-900 dark:border-slate-800">
              <h3 className="text-xs font-black uppercase tracking-widest text-neutral-900 dark:text-white flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                Executive Go/No-Go Decision
              </h3>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                workflow.finalDecision === 'launch' ? 'bg-emerald-100 text-emerald-950 border border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800' :
                workflow.finalDecision === 'reject' ? 'bg-rose-100 text-rose-950 border border-rose-300 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800' :
                'bg-amber-100 text-amber-950 border border-amber-300 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800'
              }`}>
                {workflow.finalDecision}
              </span>
            </div>

            {/* Decision Radio Buttons */}
            <div className="space-y-2.5">
              {(['research', 'validate', 'hold', 'launch', 'reject'] as const).map((dec) => {
                const isSelected = workflow.finalDecision === dec;
                const isLaunch = dec === 'launch';
                const isDisabled = isLaunch && !workflow.isGatekeeperPassed;

                return (
                  <button
                    key={dec}
                    onClick={() => !isDisabled && handleDecisionChange(dec)}
                    disabled={isDisabled}
                    className={`w-full p-3 rounded-2xl border-2 text-left transition-all flex items-center justify-between shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none min-h-[44px] ${
                      isSelected 
                        ? 'bg-neutral-900 dark:bg-slate-950 text-white border-neutral-900 dark:border-slate-800'
                        : isDisabled
                        ? 'bg-neutral-100 dark:bg-slate-900 text-neutral-400 dark:text-slate-600 border-neutral-300 dark:border-slate-800 cursor-not-allowed opacity-60'
                        : 'bg-white dark:bg-slate-900 text-neutral-900 dark:text-slate-100 border-neutral-900 dark:border-slate-800 hover:bg-neutral-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div>
                      <div className="text-xs font-black uppercase tracking-wider flex items-center gap-1.5">
                        {dec === 'research' && '🔍 1. Researching'}
                        {dec === 'validate' && '📊 2. Active Validation'}
                        {dec === 'hold' && '⏸️ 3. Hold / On Watch'}
                        {dec === 'launch' && '🚀 4. Authorize Launch'}
                        {dec === 'reject' && '❌ 5. Reject Opportunity'}
                      </div>
                      <p className={`text-[11px] mt-0.5 font-medium ${isSelected ? 'text-neutral-300 dark:text-slate-300' : 'text-neutral-500 dark:text-slate-400'}`}>
                        {dec === 'research' && 'Gathering initial search & demand data.'}
                        {dec === 'validate' && 'Deep supplier & compliance investigation.'}
                        {dec === 'hold' && 'Paused pending market or cost shifts.'}
                        {dec === 'launch' && 'All gates cleared. Inventory & PPC war chest approved.'}
                        {dec === 'reject' && 'Fatal flaw, IP risk, or negative margin.'}
                      </p>
                    </div>
                    {isSelected && <CheckCircle2 className="w-5 h-5 text-amber-400 shrink-0 ml-2" />}
                    {isDisabled && <Lock className="w-4 h-4 text-neutral-400 shrink-0 ml-2" />}
                  </button>
                );
              })}
            </div>

            {/* Decision Rationale Note */}
            <div className="space-y-2 pt-2 border-t border-neutral-200 dark:border-slate-800">
              <label className="block text-xs font-bold text-neutral-900 dark:text-white">Executive Decision Rationale</label>
              <textarea
                rows={3}
                value={decisionNoteInput}
                onChange={(e) => setDecisionNoteInput(e.target.value)}
                placeholder="Enter executive sign-off summary or reason for hold/rejection..."
                className="w-full px-3 py-2 text-xs bg-neutral-50 dark:bg-slate-950 border-2 border-neutral-900 dark:border-slate-800 rounded-xl font-medium text-neutral-900 dark:text-slate-100"
              />
              <button
                onClick={() => handleDecisionChange(workflow.finalDecision)}
                className="w-full py-2.5 bg-neutral-900 dark:bg-slate-800 hover:bg-neutral-800 dark:hover:bg-slate-700 text-white text-xs font-black uppercase rounded-xl border-2 border-neutral-900 dark:border-slate-700 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] dark:shadow-none transition-colors min-h-[44px]"
              >
                Save Decision Rationale
              </button>
            </div>

            {/* Governance Reminder */}
            <div className="p-3.5 bg-amber-50 dark:bg-amber-950/40 rounded-2xl border border-amber-300 dark:border-amber-800 text-xs text-amber-950 dark:text-amber-300 space-y-1">
              <span className="font-bold block flex items-center gap-1">
                <ShieldCheck className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                Compliance Governance
              </span>
              <p className="text-[11px] text-amber-900 dark:text-amber-300">
                High opportunity scores cannot bypass IP clearance, product restriction reviews, or unit economics thresholds.
              </p>
            </div>

          </div>
        </div>

      </div>

    </div>
  );
};
