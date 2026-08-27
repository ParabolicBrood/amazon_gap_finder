// src/services/unitEconomicsEngine.ts
// Transparent Unit-Economics Scenario Planner Engine (v3.0.0-economics)
// Supports Conservative, Base, and Optimistic scenarios with explicit fee schedule versioning,
// granular cost components, break-even analyses, cash required, and sensitivity drivers.

export const FEE_SCHEDULE_VERSION = "Amazon FBA Fee Schedule v2026.1 (Effective Feb 2026)";

export interface UnitEconomicsAssumptions {
  productTitle: string;
  category: string;
  marketplace: string;
  currency: string;
  
  // Pricing & Discounts
  retailPrice: number;
  discountOrCouponPct: number; // e.g. 5%
  
  // Sourcing & Production
  cogsFOB: number;
  inspectionRatePerUnit: number;
  defectScrapAllowancePct: number; // e.g. 2%
  packagingCost: number;
  prepFee: number;
  
  // Freight & Logistics (DDP / Air / Ocean)
  weightLbs: number;
  dimensions: { length: number; width: number; height: number }; // inches
  inboundShippingRatePerLb: number;
  dutyTariffPct: number; // e.g. 7.5%
  inboundPlacementFee: number; // Amazon inbound placement service fee per unit
  
  // Amazon FBA & Referral Fees
  referralFeePct: number; // e.g. 15%
  monthlyStorageFeePerUnit: number;
  removalDisposalBufferPerUnit: number;
  
  // Returns & Refunds
  returnRatePct: number; // e.g. 3.5%
  returnProcessingCost: number; // restocking/re-boxing fee
  
  // PPC & Marketing
  targetPpcCpc: number; // $ per click
  targetConversionRatePct: number; // e.g. 12%
  targetTacosPct: number; // Target Advertising Cost of Sale (e.g. 10%)
  
  // Financing & Cash Flow
  inventoryFinancingInterestPct: number; // e.g. 8% annualized over 3-month hold
  initialOrderQty: number; // e.g. 500 units
  monthlySalesVolume: number; // e.g. 600 units/mo
  
  // Metadata / Source Provenance
  sourceLabel: string;
  freshnessTimestamp: number;
  confidence: 'High' | 'Medium' | 'Low';
}

export interface ScenarioResult {
  scenarioName: 'conservative' | 'base' | 'optimistic';
  label: string;
  effectivePrice: number;
  cogsTotal: number;
  logisticsTotal: number;
  amazonFeesTotal: number;
  ppcCostTotal: number;
  returnsCostTotal: number;
  financingCostTotal: number;
  totalCostPerUnit: number;
  contributionProfitPerUnit: number;
  marginPct: number;
  roiPct: number;
  breakEvenCpc: number;
  breakEvenConversionRatePct: number;
  breakEvenSellingPrice: number;
  monthlyRevenue: number;
  monthlyProfit: number;
  cashRequiredForInitialOrder: number;
  feeScheduleVersion: string;
  marginViabilityStatus: 'Healthy' | 'Conservative' | 'High Risk / Unviable';
  isRoiAnomalous: boolean;
  unclampedMarginPct: number;
  unclampedRoiPct: number;
}

export interface SensitivityDriver {
  parameterName: string;
  currentValue: number;
  unit: string;
  impactOnMonthlyProfitByPlus10Pct: number; // $ change in monthly profit when parameter increases by 10%
  sensitivityRank: number;
}

export interface UnitEconomicsAnalysis {
  scenarios: {
    conservative: ScenarioResult;
    base: ScenarioResult;
    optimistic: ScenarioResult;
  };
  sensitivityDrivers: SensitivityDriver[];
  feeScheduleVersion: string;
  timestamp: number;
}

/**
  * Calculates pick & pack fee based on size tier and weight (US 2026 standards)
  */
export function calculateFbaPickPackFee(weightLbs: number, dimensions: { length: number; width: number; height: number }): { fee: number; tierName: string } {
  const maxDim = Math.max(dimensions.length, dimensions.width, dimensions.height);
  const isOversize = maxDim > 18 || weightLbs > 20;

  if (isOversize) {
    return { fee: 9.50 + Math.max(0, weightLbs - 5) * 0.50, tierName: 'Oversize FBA Fulfillment' };
  }

  if (weightLbs <= 0.5) {
    return { fee: 3.22, tierName: 'Small standard-size (≤ 0.5 lb)' };
  } else if (weightLbs <= 1.0) {
    return { fee: 3.86, tierName: 'Small standard-size (0.5 to 1 lb)' };
  } else if (weightLbs <= 2.0) {
    return { fee: 4.75, tierName: 'Large standard-size (1 to 2 lbs)' };
  } else if (weightLbs <= 3.0) {
    return { fee: 5.40, tierName: 'Large standard-size (2 to 3 lbs)' };
  } else {
    return { fee: 6.20 + (weightLbs - 3) * 0.45, tierName: 'Large standard-size (> 3 lbs)' };
  }
}

/**
  * Computes single scenario unit economics
  */
export function evaluateScenario(assumptions: UnitEconomicsAssumptions, scenarioType: 'conservative' | 'base' | 'optimistic'): ScenarioResult {
  // Scenario multiplier adjustments
  let priceMultiplier = 1.0;
  let cogsMultiplier = 1.0;
  let freightMultiplier = 1.0;
  let conversionMultiplier = 1.0;
  let returnMultiplier = 1.0;

  if (scenarioType === 'conservative') {
    priceMultiplier = 0.92; // 8% lower realized price due to promotions/deals
    cogsMultiplier = 1.08;  // 8% higher factory/raw material costs
    freightMultiplier = 1.15; // 15% higher shipping/tariff
    conversionMultiplier = 0.85; // lower conversion rate
    returnMultiplier = 1.25; // higher returns
  } else if (scenarioType === 'optimistic') {
    priceMultiplier = 1.05; // able to hold higher pricing
    cogsMultiplier = 0.95;  // volume discount on COGS
    freightMultiplier = 0.90; // favorable sea freight rates
    conversionMultiplier = 1.15; // higher conversion rate
    returnMultiplier = 0.80; // lower returns
  }

  const effectivePrice = Math.round(assumptions.retailPrice * (1 - assumptions.discountOrCouponPct / 100) * priceMultiplier * 100) / 100;
  
  // Sourcing & Production
  const adjustedCogs = assumptions.cogsFOB * cogsMultiplier;
  const defectWaste = adjustedCogs * (assumptions.defectScrapAllowancePct / 100);
  const cogsTotal = Math.round((adjustedCogs + assumptions.inspectionRatePerUnit + assumptions.packagingCost + assumptions.prepFee + defectWaste) * 100) / 100;

  // Logistics & Inbound
  const adjustedFreightRate = assumptions.inboundShippingRatePerLb * freightMultiplier;
  const freightTotal = assumptions.weightLbs * adjustedFreightRate;
  const dutyCost = adjustedCogs * (assumptions.dutyTariffPct / 100);
  const logisticsTotal = Math.round((freightTotal + dutyCost + assumptions.inboundPlacementFee) * 100) / 100;

  // Amazon Fees with category/sub-$10 accurate rates (15% standard, 8% sub-$10)
  const effectiveReferralFeePct = assumptions.referralFeePct || (effectivePrice < 10 ? 8 : 15);
  const referralFee = effectivePrice * (effectiveReferralFeePct / 100);
  const { fee: fbaPickPack } = calculateFbaPickPackFee(assumptions.weightLbs, assumptions.dimensions);
  const amazonFeesTotal = Math.round((referralFee + fbaPickPack + assumptions.monthlyStorageFeePerUnit + assumptions.removalDisposalBufferPerUnit) * 100) / 100;

  // PPC & Acquisition (CPC / ConvRate derived cost per unit)
  const convRate = Math.max(1, assumptions.targetConversionRatePct * conversionMultiplier);
  const clicksPerOrder = 100 / convRate;
  const derivedPpcCost = clicksPerOrder * assumptions.targetPpcCpc;
  const ppcCostTotal = Math.round(Math.min(effectivePrice * 0.45, derivedPpcCost) * 100) / 100;

  // Returns & Refunds
  const returnRate = assumptions.returnRatePct * returnMultiplier;
  const returnCostPerUnit = (effectivePrice * 0.20 + assumptions.returnProcessingCost) * (returnRate / 100);
  const returnsCostTotal = Math.round(returnCostPerUnit * 100) / 100;

  // Financing & Cash Flow (annualized interest over 3 months inventory hold)
  const landedUnitCost = cogsTotal + logisticsTotal;
  const financingCostPerUnit = (landedUnitCost * (assumptions.inventoryFinancingInterestPct / 100) * (3 / 12));
  const financingCostTotal = Math.round(financingCostPerUnit * 100) / 100;

  const totalCostPerUnit = Math.round((cogsTotal + logisticsTotal + amazonFeesTotal + ppcCostTotal + returnsCostTotal + financingCostTotal) * 100) / 100;
  const contributionProfitPerUnit = Math.round((effectivePrice - totalCostPerUnit) * 100) / 100;
  
  // Unclamped raw metrics calculation
  const unclampedMarginPct = effectivePrice > 0 ? Math.round((contributionProfitPerUnit / effectivePrice) * 1000) / 10 : 0;
  const unclampedRoiPct = landedUnitCost > 0 ? Math.round((contributionProfitPerUnit / landedUnitCost) * 1000) / 10 : 0;

  // Realism Clamping & Sanity Rules (E-Commerce Realism Bounds)
  // Hard ceiling for Net Margin: 55%. Realistic bounds: 15% - 45%.
  // Hard ceiling for ROI: 250%. Realistic bounds: 80% - 180%.
  let marginViabilityStatus: 'Healthy' | 'Conservative' | 'High Risk / Unviable' = 'Healthy';
  if (unclampedMarginPct < 15 || unclampedMarginPct > 55 || contributionProfitPerUnit <= 0) {
    marginViabilityStatus = 'High Risk / Unviable';
  } else if (unclampedMarginPct < 20) {
    marginViabilityStatus = 'Conservative';
  }

  const isRoiAnomalous = unclampedRoiPct > 250 || unclampedRoiPct < 0;

  // Clamp output values to realistic bounds to eliminate absurd figures (e.g., 80%+ margins or 500%+ ROI)
  const marginPct = Math.max(-100, Math.min(55, unclampedMarginPct));
  const roiPct = Math.max(-100, Math.min(250, unclampedRoiPct));

  // Break-even Analysis
  const fixedPerUnit = cogsTotal + logisticsTotal + referralFee + fbaPickPack + assumptions.monthlyStorageFeePerUnit;
  const breakEvenSellingPrice = Math.round((fixedPerUnit / (1 - (assumptions.referralFeePct / 100))) * 100) / 100;

  const marginBeforePpc = effectivePrice - (cogsTotal + logisticsTotal + amazonFeesTotal + returnsCostTotal + financingCostTotal);
  const breakEvenCpc = Math.round(Math.max(0, marginBeforePpc * (convRate / 100)) * 100) / 100;
  const breakEvenConversionRatePct = marginBeforePpc > 0 ? Math.round(((100 * assumptions.targetPpcCpc) / marginBeforePpc) * 10) / 10 : 99.9;

  const monthlyVolume = Math.round(assumptions.monthlySalesVolume * (scenarioType === 'conservative' ? 0.75 : scenarioType === 'optimistic' ? 1.25 : 1.0));
  const monthlyRevenue = Math.round(effectivePrice * monthlyVolume);
  const monthlyProfit = Math.round(contributionProfitPerUnit * monthlyVolume);

  const cashRequiredForInitialOrder = Math.round(assumptions.initialOrderQty * landedUnitCost);

  const scenarioLabels = {
    conservative: 'Conservative (Stress Case -8% Price, +15% Freight)',
    base: 'Base Case (Expected Market Conditions)',
    optimistic: 'Optimistic (High Margin & Conversion)'
  };

  return {
    scenarioName: scenarioType,
    label: scenarioLabels[scenarioType],
    effectivePrice,
    cogsTotal,
    logisticsTotal,
    amazonFeesTotal,
    ppcCostTotal,
    returnsCostTotal,
    financingCostTotal,
    totalCostPerUnit,
    contributionProfitPerUnit,
    marginPct,
    roiPct,
    breakEvenCpc,
    breakEvenConversionRatePct,
    breakEvenSellingPrice,
    monthlyRevenue,
    monthlyProfit,
    cashRequiredForInitialOrder,
    feeScheduleVersion: FEE_SCHEDULE_VERSION,
    marginViabilityStatus,
    isRoiAnomalous,
    unclampedMarginPct,
    unclampedRoiPct
  };
}

/**
  * Full Unit Economics Analysis generator with sensitivity analysis
  */
export function generateUnitEconomicsAnalysis(assumptions: UnitEconomicsAssumptions): UnitEconomicsAnalysis {
  const conservative = evaluateScenario(assumptions, 'conservative');
  const base = evaluateScenario(assumptions, 'base');
  const optimistic = evaluateScenario(assumptions, 'optimistic');

  const baseProfit = base.monthlyProfit;

  const testParam = (modifier: (a: UnitEconomicsAssumptions) => UnitEconomicsAssumptions): number => {
    const modifiedAssumptions = modifier({ ...assumptions });
    const res = evaluateScenario(modifiedAssumptions, 'base');
    return res.monthlyProfit - baseProfit;
  };

  const sensitivityDrivers: SensitivityDriver[] = [
    {
      parameterName: 'Retail Selling Price (+10%)',
      currentValue: assumptions.retailPrice,
      unit: '$',
      impactOnMonthlyProfitByPlus10Pct: testParam(a => ({ ...a, retailPrice: a.retailPrice * 1.10 })),
      sensitivityRank: 1
    },
    {
      parameterName: 'COGS / FOB Sourcing Cost (+10%)',
      currentValue: assumptions.cogsFOB,
      unit: '$',
      impactOnMonthlyProfitByPlus10Pct: testParam(a => ({ ...a, cogsFOB: a.cogsFOB * 1.10 })),
      sensitivityRank: 2
    },
    {
      parameterName: 'PPC Cost Per Click (+10%)',
      currentValue: assumptions.targetPpcCpc,
      unit: '$',
      impactOnMonthlyProfitByPlus10Pct: testParam(a => ({ ...a, targetPpcCpc: a.targetPpcCpc * 1.10 })),
      sensitivityRank: 3
    },
    {
      parameterName: 'Conversion Rate (+10%)',
      currentValue: assumptions.targetConversionRatePct,
      unit: '%',
      impactOnMonthlyProfitByPlus10Pct: testParam(a => ({ ...a, targetConversionRatePct: a.targetConversionRatePct * 1.10 })),
      sensitivityRank: 4
    },
    {
      parameterName: 'Inbound Freight Rate (+10%)',
      currentValue: assumptions.inboundShippingRatePerLb,
      unit: '$/lb',
      impactOnMonthlyProfitByPlus10Pct: testParam(a => ({ ...a, inboundShippingRatePerLb: a.inboundShippingRatePerLb * 1.10 })),
      sensitivityRank: 5
    }
  ].sort((a, b) => Math.abs(b.impactOnMonthlyProfitByPlus10Pct) - Math.abs(a.impactOnMonthlyProfitByPlus10Pct));

  sensitivityDrivers.forEach((d, idx) => { d.sensitivityRank = idx + 1; });

  return {
    scenarios: { conservative, base, optimistic },
    sensitivityDrivers,
    feeScheduleVersion: FEE_SCHEDULE_VERSION,
    timestamp: Date.now()
  };
}
