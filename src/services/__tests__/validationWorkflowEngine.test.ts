// src/services/__tests__/validationWorkflowEngine.test.ts
import { describe, it, expect } from 'vitest';
import { validationWorkflowEngine } from '../validationWorkflowEngine';

describe('Opportunity Validation Workflow Engine (v3.0.0-validation)', () => {
  const testNicheId = 'test-niche-999';
  const testTitle = 'Silicone Air Fryer Liner Pro';

  it('1. Initializes workflow with all 8 stages unreviewed and default decision', () => {
    const wf = validationWorkflowEngine.getWorkflow(testNicheId, testTitle, 88);
    expect(wf.nicheId).toBe(testNicheId);
    expect(wf.opportunityScore).toBe(88);
    expect(Object.keys(wf.stages).length).toBe(8);
    expect(wf.stages['demand'].status).toBe('unreviewed');
    expect(wf.isGatekeeperPassed).toBe(false);
  });

  it('2. Records stage updates and logs audit history', () => {
    let wf = validationWorkflowEngine.updateStage(
      testNicheId,
      'demand',
      { status: 'approved', owner: 'Alice Analyst', note: 'Search volume confirmed at 35k/mo with upward Q4 seasonality.' },
      'Alice'
    );

    expect(wf.stages['demand'].status).toBe('approved');
    expect(wf.stages['demand'].owner).toBe('Alice Analyst');
    expect(wf.stages['demand'].auditHistory.length).toBe(1);
    expect(wf.stages['demand'].auditHistory[0].author).toBe('Alice');
  });

  it('3. Enforces gatekeepers: High opportunity score cannot bypass compliance/IP or economics gates', () => {
    // Score is 88 (high), but Trademark/IP, Compliance, and Unit Economics are still unreviewed/blocked
    const wf = validationWorkflowEngine.getWorkflow(testNicheId, testTitle, 88);
    
    const result = validationWorkflowEngine.setFinalDecision(
      testNicheId,
      'launch',
      'Attempting to launch without clearing compliance.',
      'Director'
    );

    expect(result.error).toBeDefined();
    expect(result.workflow.finalDecision).not.toBe('launch');
    expect(result.workflow.blockerSummary.length).toBeGreaterThan(0);
  });

  it('4. Allows LAUNCH decision only when all mandatory gates (Trademark/IP, Compliance, Unit Economics) are approved', () => {
    // Approve Demand
    validationWorkflowEngine.updateStage(testNicheId, 'demand', { status: 'approved', note: 'Demand verified.' }, 'Analyst');
    // Approve Trademark/IP
    validationWorkflowEngine.updateStage(testNicheId, 'trademark_ip', { status: 'approved', note: 'Clear USPTO check.' }, 'Legal Reviewer');
    // Approve Compliance
    validationWorkflowEngine.updateStage(testNicheId, 'compliance_restriction', { status: 'approved', note: 'FDA & CPC compliant.' }, 'Compliance Officer');
    // Approve Unit Economics
    validationWorkflowEngine.updateStage(testNicheId, 'unit_economics', { status: 'approved', note: 'Net margin 38.5%.' }, 'Finance Lead');
    // Approve remaining stages for full launch
    validationWorkflowEngine.updateStage(testNicheId, 'serp_competitor', { status: 'approved' });
    validationWorkflowEngine.updateStage(testNicheId, 'supplier_moq', { status: 'approved' });
    validationWorkflowEngine.updateStage(testNicheId, 'sample_defect', { status: 'approved' });
    validationWorkflowEngine.updateStage(testNicheId, 'launch_budget', { status: 'approved' });

    const result = validationWorkflowEngine.setFinalDecision(
      testNicheId,
      'launch',
      'All 8 validation gates successfully approved. Authorized for launch.',
      'Executive Committee'
    );

    expect(result.error).toBeUndefined();
    expect(result.workflow.finalDecision).toBe('launch');
    expect(result.workflow.isGatekeeperPassed).toBe(true);
  });

  it('5. Generates exportable Markdown summary report', () => {
    const wf = validationWorkflowEngine.getWorkflow(testNicheId, testTitle, 88);
    const markdown = validationWorkflowEngine.generateMarkdownSummary(wf);

    expect(markdown).toContain('# Opportunity Validation Decision Report');
    expect(markdown).toContain(testTitle);
    expect(markdown).toContain('3. Trademark & IP Review');
    expect(markdown).toContain('Disclaimer');
  });
});
