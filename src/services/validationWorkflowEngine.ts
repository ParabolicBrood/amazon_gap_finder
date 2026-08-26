// src/services/validationWorkflowEngine.ts
// Opportunity Validation Workflow Engine (v3.0.0-validation)
// Transforms promising opportunity scores into disciplined go/no-go decisions across 9 rigorous validation stages.

export type ValidationStageId = 
  | 'demand'
  | 'serp_competitor'
  | 'trademark_ip'
  | 'compliance_restriction'
  | 'supplier_moq'
  | 'sample_defect'
  | 'unit_economics'
  | 'launch_budget';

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
    title: '1. Demand Validation',
    description: 'Verify search volume trends, seasonality, keyword stability, and addressable market size.'
  },
  {
    id: 'serp_competitor',
    title: '2. SERP & Competitor Validation',
    description: 'Analyze top 10 competitors, review velocity, rating distribution, and differentiation gaps.'
  },
  {
    id: 'trademark_ip',
    title: '3. Trademark & IP Review',
    description: 'Check USPTO / WIPO trademark registries, patent clearance, and brand name availability.',
    legalDisclaimer: 'Disclaimer: This review workflow is an internal preliminary check and does not constitute formal legal advice or legal conclusions. Qualified professional trademark counsel should be consulted.'
  },
  {
    id: 'compliance_restriction',
    title: '4. Product Restriction & Compliance',
    description: 'Verify Amazon gated categories, hazmat status, FDA/CPC/CE testing requirements, and children product safety.',
    legalDisclaimer: 'Disclaimer: Compliance checks are preliminary workflow guides and may require qualified regulatory compliance testing and expert certification.'
  },
  {
    id: 'supplier_moq',
    title: '5. Supplier Quote & MOQ Validation',
    description: 'Evaluate Alibaba / direct supplier unit quotes, Minimum Order Quantities (MOQ), lead times, and Incoterms (FOB/EXW).'
  },
  {
    id: 'sample_defect',
    title: '6. Sample Testing & Defect Risk',
    description: 'Inspect physical golden samples, review defect/return failure modes, drop tests, and packaging integrity.'
  },
  {
    id: 'unit_economics',
    title: '7. Unit Economics Approval',
    description: 'Validate landed cost, Amazon referral/FBA fees, storage, prep, and minimum net margin threshold (>= 25%).'
  },
  {
    id: 'launch_budget',
    title: '8. Launch Budget Approval',
    description: 'Approve total capital allocation including initial inventory production, freight, PPC launch ad war chest, and cash flow buffer.'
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
        const parsed = JSON.parse(stored);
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

    wf.stages['launch_budget'].auditHistory.unshift({
      timestamp: Date.now(),
      author,
      action: `Final Decision set to ${decision.toUpperCase()}`,
      prevStatus: wf.stages['launch_budget'].status,
      newStatus: wf.stages['launch_budget'].status,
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

    const trademarkStage = wf.stages['trademark_ip'];
    const complianceStage = wf.stages['compliance_restriction'];
    const economicsStage = wf.stages['unit_economics'];

    if (trademarkStage.status === 'blocked' || trademarkStage.status === 'rejected') {
      blockers.push('Trademark & IP Review is blocked or rejected.');
    } else if (trademarkStage.status === 'unreviewed') {
      blockers.push('Trademark & IP Review is unreviewed (mandatory gate).');
    }

    if (complianceStage.status === 'blocked' || complianceStage.status === 'rejected') {
      blockers.push('Product Restriction & Compliance review is blocked or rejected.');
    } else if (complianceStage.status === 'unreviewed') {
      blockers.push('Product Restriction & Compliance review is unreviewed (mandatory gate).');
    }

    if (economicsStage.status === 'blocked' || economicsStage.status === 'rejected') {
      blockers.push('Unit Economics approval is blocked or rejected (negative economics risk).');
    } else if (economicsStage.status === 'unreviewed') {
      blockers.push('Unit Economics approval is unreviewed (mandatory gate).');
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

    lines.push(`## 9-Stage Validation Workflow Checklist`);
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
