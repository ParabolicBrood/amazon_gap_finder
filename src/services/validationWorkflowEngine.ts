// src/services/validationWorkflowEngine.ts
// Opportunity Validation Workflow Engine (v3.0.0-validation)
import { safeJsonParse } from './security/csvSanitizer';
// Transforms promising opportunity scores into disciplined go/no-go decisions across 9 rigorous validation stages.

export type ValidationStageId = 
  | 'demand'
  | 'serp_competitor'
  | 'unit_economics'
  | 'review_defect'
  | 'supplier_moq'
  | 'trademark_compliance';

export type StageStatus = 'unreviewed' | 'in_progress' | 'approved' | 'blocked' | 'rejected';

export type FinalDecision = 'research' | 'validate' | 'launch' | 'hold' | 'reject';

export interface AuditLogEntry {
  timestamp: number;
  author: string;
  action: string;
  prevStatus: StageStatus;
  newStatus: StageStatus;
  note: string;
}

export interface ValidationStageRecord {
  stageId: ValidationStageId;
  title: string;
  description: string;
  legalDisclaimer?: string;
  status: StageStatus;
  owner: string;
  note: string;
  evidenceLinks: string[]; // URLs or attachment references
  updatedAt: number;
  auditHistory: AuditLogEntry[];
}

export interface OpportunityValidationWorkflow {
  id: string; // workflow id or niche id
  nicheId: string;
  nicheTitle: string;
  opportunityScore: number; // e.g. 0 to 100
  userId: string;
  finalDecision: FinalDecision;
  decisionNote: string;
  stages: Record<ValidationStageId, ValidationStageRecord>;
  blockerSummary: string[];
  isGatekeeperPassed: boolean;
  createdAt: number;
  updatedAt: number;
}

export const STAGE_DEFINITIONS: Array<{ id: ValidationStageId; title: string; description: string; legalDisclaimer?: string }> = [
  {
    id: 'demand',
    title: '1. Search Demand & Relevancy Gap Verification',
    description: 'Verify live Amazon search volume trends, keyword stability, intent segmentation, and relevancy gap voids.'
  },
  {
    id: 'serp_competitor',
    title: '2. Competitor Review Barrier & Moat Audit',
    description: 'Analyze top 10 SERP competitor review counts, rating distribution, brand dominance, and launch moat opportunities.'
  },
  {
    id: 'unit_economics',
    title: '3. Landed Unit Economics & FBA Fee Check',
    description: 'Validate landed FOB/DDP costs, Amazon referral/FBA fulfillment fees, PPC estimates, and minimum net margin threshold (>= 25%).'
  },
  {
    id: 'review_defect',
    title: '4. Review Defect Mining & Moat Strategy',
    description: 'Mine 1-star/2-star customer complaints to design engineering solutions, quality upgrades, and differentiation moats.'
  },
  {
    id: 'supplier_moq',
    title: '5. Supplier Feasibility & RFQ Sourcing',
    description: 'Evaluate Alibaba / factory unit quotes, Minimum Order Quantities (MOQ), lead times, and Incoterms (FOB/DDP).'
  },
  {
    id: 'trademark_compliance',
    title: '6. Trademark, Patent & Regulatory Clearance',
    description: 'Check USPTO/WIPO trademark registries, patent clearance, hazmat/FDA/CPC compliance, and brand name safety.',
    legalDisclaimer: 'Disclaimer: This review workflow is an internal preliminary check and does not constitute formal legal advice. Qualified professional trademark and regulatory counsel should be consulted.'
  }
];

const LS_WORKFLOWS_KEY = 'amazon_gap_finder_validation_workflows_v3';
let memoryStore: Record<string, OpportunityValidationWorkflow> = {};

export const validationWorkflowEngine = {
  /**
    * Load or initialize a validation workflow for a specific niche opportunity
    */
  getWorkflow(nicheId: string, nicheTitle: string, opportunityScore: number, userId = 'local-user'): OpportunityValidationWorkflow {
    const all = this.getAllWorkflows();
    if (all[nicheId]) {
      // Ensure score & title are up to date
      const wf = all[nicheId];
      wf.opportunityScore = opportunityScore;
      wf.nicheTitle = nicheTitle;
      this.evaluateGatekeepers(wf);
      return wf;
    }

    // Initialize brand new workflow with unreviewed stages
    const stages = {} as Record<ValidationStageId, ValidationStageRecord>;
    STAGE_DEFINITIONS.forEach(def => {
      stages[def.id] = {
        stageId: def.id,
        title: def.title,
        description: def.description,
        legalDisclaimer: def.legalDisclaimer,
        status: 'unreviewed',
        owner: 'Unassigned',
        note: '',
        evidenceLinks: [],
        updatedAt: Date.now(),
        auditHistory: []
      };
    });

    const newWf: OpportunityValidationWorkflow = {
      id: nicheId,
      nicheId,
      nicheTitle,
      opportunityScore,
      userId,
      finalDecision: opportunityScore >= 75 ? 'validate' : 'research',
      decisionNote: 'Initial workflow initialized from opportunity scorecard.',
      stages,
      blockerSummary: [],
      isGatekeeperPassed: false,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    this.evaluateGatekeepers(newWf);
    all[nicheId] = newWf;
    this.saveAllWorkflows(all);
    return newWf;
  },

  getAllWorkflows(): Record<string, OpportunityValidationWorkflow> {
    try {
      if (typeof localStorage === 'undefined') {
        return memoryStore;
      }
      const stored = localStorage.getItem(LS_WORKFLOWS_KEY);
      if (stored) {
        const parsed = safeJsonParse<Record<string, OpportunityValidationWorkflow>>(stored, memoryStore);
        memoryStore = { ...memoryStore, ...parsed };
      }
      return memoryStore;
    } catch {
      return memoryStore;
    }
  },

  saveAllWorkflows(workflows: Record<string, OpportunityValidationWorkflow>): void {
    memoryStore = { ...workflows };
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(LS_WORKFLOWS_KEY, JSON.stringify(workflows));
      }
    } catch (err) {
      console.error('Failed to save validation workflows to localStorage:', err);
    }
  },

  /**
    * Update a specific stage in a workflow with audit history and gatekeeper validation
    */
  updateStage(
    nicheId: string,
    stageId: ValidationStageId,
    updates: Partial<ValidationStageRecord>,
    author = 'Product Manager'
  ): OpportunityValidationWorkflow {
    const all = this.getAllWorkflows();
    let wf = all[nicheId];
    if (!wf) {
      wf = this.getWorkflow(nicheId, 'Opportunity ' + nicheId, 75);
    }

    const stage = wf.stages[stageId];
    const prevStatus = stage.status;
    const newStatus = updates.status !== undefined ? updates.status : prevStatus;

    if (updates.owner !== undefined) stage.owner = updates.owner;
    if (updates.note !== undefined) stage.note = updates.note;
    if (updates.evidenceLinks !== undefined) stage.evidenceLinks = updates.evidenceLinks;
    if (updates.status !== undefined) stage.status = updates.status;

    stage.updatedAt = Date.now();

    // Add audit entry if status or note changed
    if (prevStatus !== newStatus || updates.note !== undefined) {
      stage.auditHistory.unshift({
        timestamp: Date.now(),
        author,
        action: prevStatus !== newStatus ? `Status changed from ${prevStatus} to ${newStatus}` : 'Note or evidence updated',
        prevStatus,
        newStatus,
        note: stage.note
      });
    }

    this.evaluateGatekeepers(wf);
    wf.updatedAt = Date.now();
    all[nicheId] = wf;
    this.saveAllWorkflows(all);
    return wf;
  },

  /**
    * Update final decision with mandatory gatekeeper checks
    */
  setFinalDecision(
    nicheId: string,
    decision: FinalDecision,
    decisionNote: string,
    author = 'Product Director'
  ): { workflow: OpportunityValidationWorkflow; error?: string } {
    const all = this.getAllWorkflows();
    let wf = all[nicheId];
    if (!wf) {
      wf = this.getWorkflow(nicheId, 'Opportunity ' + nicheId, 75);
    }

    this.evaluateGatekeepers(wf);

    // Gatekeeper rule: A high opportunity score must not bypass compliance/IP or negative-economics gates
    if (decision === 'launch' && !wf.isGatekeeperPassed) {
      return {
        workflow: wf,
        error: `Cannot authorize LAUNCH: Unresolved blockers or unapproved critical gates (Trademark/IP, Compliance, or Unit Economics). A high opportunity score cannot bypass compliance or negative economics.`
      };
    }

    wf.finalDecision = decision;
    wf.decisionNote = decisionNote;
    wf.updatedAt = Date.now();

    const lastStageId = 'trademark_compliance';
    wf.stages[lastStageId].auditHistory.unshift({
      timestamp: Date.now(),
      author,
      action: `Final Decision set to ${decision.toUpperCase()}`,
      prevStatus: wf.stages[lastStageId].status,
      newStatus: wf.stages[lastStageId].status,
      note: decisionNote
    });

    all[nicheId] = wf;
    this.saveAllWorkflows(all);
    return { workflow: wf };
  },

  /**
    * Evaluate gatekeepers and compile blockers
    */
  evaluateGatekeepers(wf: OpportunityValidationWorkflow): void {
    const blockers: string[] = [];

    const trademarkComplianceStage = wf.stages['trademark_compliance'];
    const economicsStage = wf.stages['unit_economics'];

    if (trademarkComplianceStage.status === 'blocked' || trademarkComplianceStage.status === 'rejected') {
      blockers.push('Trademark, Patent & Regulatory Clearance is blocked or rejected.');
    } else if (trademarkComplianceStage.status === 'unreviewed') {
      blockers.push('Trademark, Patent & Regulatory Clearance is unreviewed (mandatory gate).');
    }

    if (economicsStage.status === 'blocked' || economicsStage.status === 'rejected') {
      blockers.push('Landed Unit Economics & FBA Fee Check is blocked or rejected (negative economics risk).');
    } else if (economicsStage.status === 'unreviewed') {
      blockers.push('Landed Unit Economics & FBA Fee Check is unreviewed (mandatory gate).');
    }

    // Check all other stages for blockers
    Object.values(wf.stages).forEach(stage => {
      if (stage.status === 'blocked' && !blockers.some(b => b.includes(stage.title))) {
        blockers.push(`${stage.title} is blocked.`);
      }
    });

    wf.blockerSummary = blockers;
    wf.isGatekeeperPassed = blockers.length === 0;

    // If gatekeepers failed and decision was launch, automatically revert to validate or hold
    if (!wf.isGatekeeperPassed && wf.finalDecision === 'launch') {
      wf.finalDecision = 'hold';
    }
  },

  /**
    * Generate exportable Markdown research and decision summary report
    */
  generateMarkdownSummary(wf: OpportunityValidationWorkflow): string {
    const lines: string[] = [];
    lines.push(`# Opportunity Validation Decision Report`);
    lines.push(`**Niche Opportunity:** ${wf.nicheTitle} (ID: ${wf.nicheId})`);
    lines.push(`**Opportunity Score:** ${wf.opportunityScore} / 100`);
    lines.push(`**Final Decision:** **${wf.finalDecision.toUpperCase()}**`);
    lines.push(`**Gatekeeper Status:** ${wf.isGatekeeperPassed ? '✅ PASSED' : '❌ BLOCKED / UNREVIEWED'}`);
    lines.push(`**Last Updated:** ${new Date(wf.updatedAt).toLocaleString()}`);
    lines.push(``);

    if (wf.blockerSummary.length > 0) {
      lines.push(`## ⚠️ Active Blockers & Unresolved Risks`);
      wf.blockerSummary.forEach(b => lines.push(`- ${b}`));
      lines.push(``);
    }

    lines.push(`## Decision Rationale`);
    lines.push(`> ${wf.decisionNote || 'No decision rationale notes recorded.'}`);
    lines.push(``);

    lines.push(`## 6-Step Validation Workflow Checklist`);
    Object.values(wf.stages).forEach(stage => {
      const icon = stage.status === 'approved' ? '✅' : stage.status === 'blocked' ? '🛑' : stage.status === 'rejected' ? '❌' : stage.status === 'in_progress' ? '🔄' : '⏳';
      lines.push(`### ${icon} ${stage.title} [${stage.status.toUpperCase()}]`);
      lines.push(`- **Owner:** ${stage.owner}`);
      lines.push(`- **Notes:** ${stage.note || 'None'}`);
      if (stage.evidenceLinks.length > 0) {
        lines.push(`- **Evidence Links:** ${stage.evidenceLinks.join(', ')}`);
      }
      if (stage.legalDisclaimer) {
        lines.push(`- *${stage.legalDisclaimer}*`);
      }
      lines.push(``);
    });

    lines.push(`---`);
    lines.push(`*Generated by Amazon Gap Finder & Opportunity Validation Workflow v3.0.0*`);
    return lines.join('\n');
  }
};
