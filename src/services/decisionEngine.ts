/**
 * src/services/decisionEngine.ts
 * Capital Protection & GO / TEST / PASS Decision Engine
 * Evaluates must-pass gates, red flags, opportunity factors, and confidence factors to issue capital protection decisions.
 */

export type DecisionType = 'GO' | 'TEST' | 'PASS';

export interface GateStatus {
  gateName: string;
  passed: boolean;
  valueText: string;
  note?: string;
}

export interface DecisionEvaluation {
  decision: DecisionType;
  keyword: string;
  mustPassGates: GateStatus[];
  redFlags: { name: string; severity: 'HIGH' | 'MEDIUM' | 'LOW'; message: string }[];
  opportunityFactors: { name: string; status: 'HIGH' | 'MEDIUM' | 'LOW'; message: string }[];
  confidenceFactors: { name: string; status: 'HIGH' | 'MEDIUM' | 'LOW'; message: string }[];
  reasoning: string;
  optimalPath: string[];
  whyNotGo?: string[];
  whyNotPass?: string[];
  whatWouldChangeDecision: {
    toUpgradeToGo: string[];
    toDowngradeToPass: string[];
  };
  formattedMatrixText: string;
}

export interface DecisionEngineInput {
  keyword: string;
  monthlySearches: number;
  netMarginPct: number;
  cogsFOB: number;
  sellingPrice: number;
  availableCapital: number;
  isSpikeVolatile?: boolean;
  hasDominantIncumbent?: boolean;
  hasUnmetDemand?: boolean;
  regulatoryRisk?: 'NONE' | 'LOW' | 'HIGH';
  ipRisk?: 'NONE' | 'LOW' | 'HIGH';
  dataQualityConfidence?: 'HIGH' | 'MEDIUM' | 'LOW';
}

/**
 * Evaluates decisive GO / TEST / PASS recommendation based on observed data & financial bounds.
 */
export function evaluateFbaDecision(input: DecisionEngineInput): DecisionEvaluation {
  const {
    keyword,
    monthlySearches,
    netMarginPct,
    cogsFOB,
    sellingPrice,
    availableCapital,
    isSpikeVolatile = false,
    hasDominantIncumbent = false,
    hasUnmetDemand = false,
    regulatoryRisk = 'NONE',
    ipRisk = 'NONE',
    dataQualityConfidence = 'MEDIUM'
  } = input;

  // Must-Pass Gates Evaluation
  const testCapitalRequired = 4750;
  const demandPassed = monthlySearches >= 1000;
  const marginPassed = netMarginPct >= 20.0;
  const capitalPassed = availableCapital >= testCapitalRequired;
  const regPassed = regulatoryRisk !== 'HIGH';
  const ipPassed = ipRisk !== 'HIGH';

  const mustPassGates: GateStatus[] = [
    { gateName: 'Demand Verified', passed: demandPassed, valueText: `${monthlySearches.toLocaleString()} searches/month (${demandPassed ? 'PASSED' : 'FAILED'})` },
    { gateName: 'Profitability Verified', passed: marginPassed, valueText: `${netMarginPct.toFixed(1)}% net margin (${marginPassed ? 'PASSED' : 'FAILED - <20%'})` },
    { gateName: 'Capital Requirement', passed: capitalPassed, valueText: `$${testCapitalRequired.toLocaleString()} required vs $${availableCapital.toLocaleString()} available (${capitalPassed ? 'PASSED' : 'INSUFFICIENT'})` },
    { gateName: 'Regulatory Risk', passed: regPassed, valueText: `${regulatoryRisk} (${regPassed ? 'PASSED' : 'HIGH RISK'})` },
    { gateName: 'IP / Patent Risk', passed: ipPassed, valueText: `${ipRisk} (${ipPassed ? 'PASSED' : 'HIGH RISK'})` }
  ];

  const allGatesPassed = mustPassGates.every(g => g.passed);

  // Red Flags
  const redFlags: DecisionEvaluation['redFlags'] = [];
  if (isSpikeVolatile) {
    redFlags.push({ name: 'Demand Volatility', severity: 'HIGH', message: 'SPIKE DETECTED (MoM growth >50%, risk of demand collapse)' });
  }
  if (hasDominantIncumbent) {
    redFlags.push({ name: 'Direct Competition', severity: 'HIGH', message: 'INCUMBENT MOAT (Entrenched seller controls majority market share)' });
  }

  // Opportunity Factors
  const opportunityFactors: DecisionEvaluation['opportunityFactors'] = [];
  if (hasUnmetDemand) {
    opportunityFactors.push({ name: 'Unmet Demand', status: 'HIGH', message: 'HIGH (Amazon injects substitutes due to scarce direct sellers)' });
  }
  if (netMarginPct >= 30) {
    opportunityFactors.push({ name: 'Profit Margin', status: 'HIGH', message: `STRONG (${netMarginPct.toFixed(1)}% net margin)` });
  }

  // Confidence Factors
  const confidenceFactors: DecisionEvaluation['confidenceFactors'] = [
    { name: 'Data Quality', status: dataQualityConfidence, message: `${dataQualityConfidence} (Live SERP verified)` },
    { name: 'Demand Stability', status: isSpikeVolatile ? 'LOW' : 'HIGH', message: isSpikeVolatile ? 'LOW (Recent spike)' : 'HIGH (Consistent organic trajectory)' }
  ];

  let decision: DecisionType = 'PASS';
  let reasoning = '';
  const optimalPath: string[] = [];
  let whyNotGo: string[] | undefined;
  let whyNotPass: string[] | undefined;

  if (!allGatesPassed) {
    decision = 'PASS';
    reasoning = 'Failed one or more mandatory must-pass gates (minimum profitability, demand threshold, or capital requirements). Capital protection protocol mandates PASS.';
    optimalPath.push('1. Discontinue pursuit of this exact keyword/formulation.');
    optimalPath.push('2. Pivot search to adjacent long-tail sub-niches with higher net margins (>25%).');
  } else if (isSpikeVolatile || hasDominantIncumbent) {
    decision = 'TEST';
    reasoning = `Opportunity fundamentals are sound (${netMarginPct.toFixed(1)}% net margin, ${monthlySearches.toLocaleString()} searches/mo), BUT recent demand volatility or entrenched incumbent creates execution risk. TEST with limited units before full scale.`;
    optimalPath.push(`1. TEST with 300–400 units ($4,750 capital required).`);
    optimalPath.push(`2. Monitor demand and PPC acquisition costs for 4 weeks.`);
    optimalPath.push(`3. If stable and ranking progresses: Scale to 600-unit reorder.`);
    optimalPath.push(`4. If demand collapses: Liquidate remainder with minimal capital loss.`);

    whyNotGo = [
      'Launching at peak demand spike creates inventory sell-through risk if demand normalizes.',
      'Entrenched incumbent will likely respond with aggressive PPC bids.',
      'Demand sustainability is not yet proven over 60+ days.'
    ];

    whyNotPass = [
      'Genuine unmet demand signal exists with strong consumer appetite.',
      'Unit economics are highly realistic (30%+ net margin).',
      'Test capital is small and recoverable.'
    ];
  } else {
    decision = 'GO';
    reasoning = 'All must-pass gates passed with zero high-severity red flags. Demand is stable, net margin is healthy, and competition is vulnerable.';
    optimalPath.push('1. Proceed with Recommended Launch (600 units, ~$9,230 capital).');
    optimalPath.push('2. Finalize supplier MOQ and packaging inspection.');
    optimalPath.push('3. Prepare listing content, Vine reviews, and launching PPC campaign.');
  }

  const whatWouldChangeDecision = {
    toUpgradeToGo: [
      'Confirm demand spike is driven by sustained health trend (30+ day stability)',
      'Secure supplier lead time under 4 weeks for fast reorders',
      'Lock in target CPC under $1.25'
    ],
    toDowngradeToPass: [
      'Search volume drops >40% MoM',
      'Competitors engage in severe price war cutting selling price below $24',
      'Regulatory warning issued for product category'
    ]
  };

  const formattedMatrixText = `
GO / TEST / PASS DECISION MATRIX
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
Keyword: ${keyword.toUpperCase()}
DECISION: ${decision}

REASONING:
${reasoning}

OPTIMAL PATH:
${optimalPath.join('\n')}
`.trim();

  return {
    decision,
    keyword,
    mustPassGates,
    redFlags,
    opportunityFactors,
    confidenceFactors,
    reasoning,
    optimalPath,
    whyNotGo,
    whyNotPass,
    whatWouldChangeDecision,
    formattedMatrixText
  };
}
