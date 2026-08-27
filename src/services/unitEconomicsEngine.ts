// src/services/unitEconomicsEngine.ts
// Production FBA Unit-Economics Engine (v3.1.0-economics)
// Supports category-specific referral fees, weight-based FBA fulfillment fees,
// category-specific return allowances, landed COGS guardrails, and scenario planning.

export const FEE_SCHEDULE_VERSION = "Amazon FBA Fee Schedule v2026.1 (Effective Feb 2026)";

export interface UnitEconomicsAssumptions {
  productTitle: string;
  category: string;
  marketplace: string; // 'US' | 'UK' | 'DE' | 'CA'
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
  inboundPlacementFee: number; // Amazon inbound placement service fee per unit ($0.30 default)
  
  // Amazon FBA & Referral Fees
  referralFeePct?: number; // Override if explicitly specified
  monthlyStorageFeePerUnit: number;
  isPeakStorageSeason?: boolean; // Oct-Dec peak storage rate
  removalDisposalBufferPerUnit: number;
  
  // Returns & Refunds
  returnRatePct?: number; // Override if specified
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
  sourceLabel?: string;
  freshnessTimestamp?: number;
  confidence?: 'High' | 'Medium' | 'Low';
}

export interface ScenarioResult {
  scenarioName: 'conservative' | 'base' | 'optimistic';
  label: string;
  effectivePrice: number;
  cogsTotal: number;
  logisticsTotal: number;
  amazonFeesTotal: number;
  referralFeeAmount: number;
  fbaFulfillmentFeeAmount: number;
  storageFeeAmount: number;
  dimWeightLbs: number;
  billableWeightLbs: number;
  sizeTierName: string;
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
  cogsGuardrailWarning?: string;
  unclampedMarginPct: number;
  unclampedRoiPct: number;
}

export interface SensitivityDriver {
  parameterName: string;
  currentValue: number;
  unit: string;
  impactOnMonthlyProfitByPlus10Pct: number;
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
  cogsGuardrailWarning?: string;
  timestamp: number;
}

/**
 * Calculates Volumetric/Dimensional weight (lbs) using Amazon standard formula: (L x W x H) / 139
 */
export function calculateVolumetricWeight(dimensions: { length: number; width: number; height: number }): number {
  if (!dimensions || dimensions.length <= 0 || dimensions.width <= 0 || dimensions.height <= 0) {
    return 0;
  }
  const dimWeight = (dimensions.length * dimensions.width * dimensions.height) / 139;
  return Math.round(dimWeight * 100) / 100;
}

/**
 * Calculates category-specific Amazon referral fee across US/UK/DE/CA marketplaces.
 * Min Referral Fee Floor: $0.30 / £0.25 / €0.30 / CA$0.40 per unit.
 */
export function calculateCategoryReferralFee(
  price: number,
  category: string = 'Health & Household',
  marketplace: string = 'US'
): { fee: number; effectivePct: number } {
  const normCat = category.toLowerCase();
  const mkt = (marketplace || 'US').toUpperCase();
  let fee = 0;

  // Grocery tier threshold (US: $15, UK: £12, DE: €15, CA: CA$15; fallback $10 threshold handling for backward compatibility)
  const groceryThreshold = mkt === 'UK' ? 12.00 : mkt === 'DE' ? 15.00 : mkt === 'CA' ? 15.00 : 15.00;
  const minFeeFloor = mkt === 'UK' ? 0.25 : mkt === 'DE' ? 0.30 : mkt === 'CA' ? 0.40 : 0.30;

  if (normCat.includes('grocery')) {
    if (price <= groceryThreshold) {
      fee = price * 0.08;
    } else {
      fee = (groceryThreshold * 0.08) + ((price - groceryThreshold) * 0.15);
    }
  } else if (normCat.includes('health') || normCat.includes('household') || normCat.includes('supplement') || normCat.includes('beauty')) {
    if (price <= 10.00) {
      fee = price * 0.08;
    } else {
      fee = (10.00 * 0.08) + ((price - 10.00) * 0.15);
    }
  } else if (normCat.includes('electronic') || normCat.includes('mobile') || normCat.includes('camera')) {
    fee = price * 0.08;
  } else if (normCat.includes('appliance')) {
    if (price <= 300.00) {
      fee = price * 0.15;
    } else {
      fee = (300.00 * 0.15) + ((price - 300.00) * 0.08);
    }
  } else {
    fee = price * 0.15;
  }

  fee = Math.max(minFeeFloor, fee);
  const effectivePct = price > 0 ? Number(((fee / price) * 100).toFixed(2)) : 15;

  return {
    fee: Math.round(fee * 100) / 100,
    effectivePct
  };
}

/**
 * Calculates FBA Pick & Pack fee based on weight and dimension standard tiers across US, UK, DE, CA schedules.
 * Tiers: Small Standard, Large Standard (4oz, 8oz, 12oz, 16oz, 1.5lb+), Large Bulky, Extra-Large.
 */
export function calculateFbaPickPackFee(
  weightLbs: number,
  dimensions: { length: number; width: number; height: number },
  marketplace: string = 'US'
): { fee: number; tierName: string; dimWeightLbs: number; billableWeightLbs: number } {
  const mkt = (marketplace || 'US').toUpperCase();
  const dimWeightLbs = calculateVolumetricWeight(dimensions);

  // Maximum dimension limits (inches)
  const sortedDims = [dimensions.length, dimensions.width, dimensions.height].sort((a, b) => b - a);
  const longestSide = sortedDims[0] || 0;
  const medianSide = sortedDims[1] || 0;
  const shortestSide = sortedDims[2] || 0;

  const isSmallStandard = longestSide <= 15 && medianSide <= 12 && shortestSide <= 0.75 && weightLbs <= 1.0;
  const isLargeStandard = !isSmallStandard && longestSide <= 18 && medianSide <= 14 && shortestSide <= 8 && weightLbs <= 20.0;
  const isLargeBulky = !isSmallStandard && !isLargeStandard && longestSide <= 59 && medianSide <= 33 && shortestSide <= 33 && weightLbs <= 50.0;

  // Billable weight: Small standard uses unit weight. Large standard, Large Bulky & Extra-Large use max(actual, dimWeight).
  const billableWeightLbs = isSmallStandard
    ? Math.round(weightLbs * 100) / 100
    : Math.round(Math.max(weightLbs, dimWeightLbs) * 100) / 100;

  let fee = 0;
  let tierName = '';

  // Marketplace fee schedule calculation
  if (mkt === 'UK') {
    // UK FBA Fee Schedule (GBP)
    if (isSmallStandard) {
      tierName = 'Small Standard (UK)';
      fee = billableWeightLbs <= 0.2 ? 1.65 : 1.85;
    } else if (isLargeStandard) {
      if (billableWeightLbs <= 0.25) { tierName = 'Large Standard 4oz (UK)'; fee = 2.40; }
      else if (billableWeightLbs <= 0.5) { tierName = 'Large Standard 8oz (UK)'; fee = 2.75; }
      else if (billableWeightLbs <= 0.75) { tierName = 'Large Standard 12oz (UK)'; fee = 3.10; }
      else if (billableWeightLbs <= 1.0) { tierName = 'Large Standard 16oz (UK)'; fee = 3.45; }
      else { tierName = 'Large Standard 1.5lb+ (UK)'; fee = 3.80 + Math.max(0, billableWeightLbs - 1.0) * 0.35; }
    } else if (isLargeBulky) {
      tierName = 'Large Bulky (UK)';
      fee = 6.50 + Math.max(0, billableWeightLbs - 2.0) * 0.45;
    } else {
      tierName = 'Extra-Large (UK)';
      fee = 11.20 + Math.max(0, billableWeightLbs - 5.0) * 0.50;
    }
  } else if (mkt === 'DE') {
    // DE FBA Fee Schedule (EUR)
    if (isSmallStandard) {
      tierName = 'Small Standard (DE)';
      fee = billableWeightLbs <= 0.2 ? 2.10 : 2.40;
    } else if (isLargeStandard) {
      if (billableWeightLbs <= 0.25) { tierName = 'Large Standard 4oz (DE)'; fee = 3.10; }
      else if (billableWeightLbs <= 0.5) { tierName = 'Large Standard 8oz (DE)'; fee = 3.50; }
      else if (billableWeightLbs <= 0.75) { tierName = 'Large Standard 12oz (DE)'; fee = 4.00; }
      else if (billableWeightLbs <= 1.0) { tierName = 'Large Standard 16oz (DE)'; fee = 4.40; }
      else { tierName = 'Large Standard 1.5lb+ (DE)'; fee = 4.90 + Math.max(0, billableWeightLbs - 1.0) * 0.40; }
    } else if (isLargeBulky) {
      tierName = 'Large Bulky (DE)';
      fee = 7.80 + Math.max(0, billableWeightLbs - 2.0) * 0.50;
    } else {
      tierName = 'Extra-Large (DE)';
      fee = 13.50 + Math.max(0, billableWeightLbs - 5.0) * 0.60;
    }
  } else if (mkt === 'CA') {
    // CA FBA Fee Schedule (CAD)
    if (isSmallStandard) {
      tierName = 'Small Standard (CA)';
      fee = billableWeightLbs <= 0.2 ? 3.80 : 4.30;
    } else if (isLargeStandard) {
      if (billableWeightLbs <= 0.25) { tierName = 'Large Standard 4oz (CA)'; fee = 5.20; }
      else if (billableWeightLbs <= 0.5) { tierName = 'Large Standard 8oz (CA)'; fee = 5.80; }
      else if (billableWeightLbs <= 0.75) { tierName = 'Large Standard 12oz (CA)'; fee = 6.50; }
      else if (billableWeightLbs <= 1.0) { tierName = 'Large Standard 16oz (CA)'; fee = 7.10; }
      else { tierName = 'Large Standard 1.5lb+ (CA)'; fee = 7.90 + Math.max(0, billableWeightLbs - 1.0) * 0.55; }
    } else if (isLargeBulky) {
      tierName = 'Large Bulky (CA)';
      fee = 11.50 + Math.max(0, billableWeightLbs - 2.0) * 0.65;
    } else {
      tierName = 'Extra-Large (CA)';
      fee = 18.00 + Math.max(0, billableWeightLbs - 5.0) * 0.75;
    }
  } else {
    // US FBA Fee Schedule (USD v2026.1)
    if (longestSide > 18 || billableWeightLbs > 20) {
      const extraWeight = Math.max(0, billableWeightLbs - 1.0);
      fee = 9.73 + extraWeight * 0.42;
      tierName = 'Large Bulky / Oversize';
    } else if (billableWeightLbs <= 0.5) {
      fee = 3.22;
      tierName = 'Small Standard (≤ 0.5 lb / 8oz)';
    } else if (billableWeightLbs <= 1.0) {
      fee = 3.86;
      tierName = 'Small / Large Standard (0.5 to 1 lb / 16oz)';
    } else if (billableWeightLbs <= 2.0) {
      fee = 4.75;
      tierName = 'Large Standard (1 to 2 lbs)';
    } else if (billableWeightLbs <= 3.0) {
      fee = 5.40;
      tierName = 'Large Standard (2 to 3 lbs / 1.5lb+)';
    } else {
      const extraWeight = billableWeightLbs - 3.0;
      fee = 6.20 + extraWeight * 0.38;
      tierName = 'Large Standard (> 3 lbs)';
    }
  }

  return {
    fee: Math.round(fee * 100) / 100,
    tierName,
    dimWeightLbs,
    billableWeightLbs
  };
}

/**
 * Calculates FBA Monthly Storage Fee per unit based on item volume (cubic feet) and season (Standard Jan-Sep vs Peak Oct-Dec).
 */
export function calculateMonthlyStorageFee(
  dimensions: { length: number; width: number; height: number },
  isPeakSeason: boolean = false,
  marketplace: string = 'US'
): number {
  if (!dimensions || dimensions.length <= 0 || dimensions.width <= 0 || dimensions.height <= 0) {
    return 0.18; // Default fallback
  }

  const volumeCubicInches = dimensions.length * dimensions.width * dimensions.height;
  const volumeCubicFeet = volumeCubicInches / 1728;

  const mkt = (marketplace || 'US').toUpperCase();
  let ratePerCubicFoot = 0.87; // Standard Jan-Sep rate (US)

  if (mkt === 'UK') {
    ratePerCubicFoot = isPeakSeason ? 1.10 : 0.75; // GBP
  } else if (mkt === 'DE') {
    ratePerCubicFoot = isPeakSeason ? 1.25 : 0.85; // EUR
  } else if (mkt === 'CA') {
    ratePerCubicFoot = isPeakSeason ? 3.10 : 2.10; // CAD
  } else {
    ratePerCubicFoot = isPeakSeason ? 2.40 : 0.87; // USD
  }

  const monthlyFee = volumeCubicFeet * ratePerCubicFoot;
  return Math.max(0.05, Math.round(monthlyFee * 100) / 100);
}

/**
 * Retrieves default return/damage allowance rate by category (Section 4.1).
 */
export function getCategoryReturnRatePct(category: string = 'Health & Household'): number {
  const normCat = category.toLowerCase();
  if (normCat.includes('supplement') || normCat.includes('dietary') || normCat.includes('health') || normCat.includes('grocery')) {
    return 2.5;
  } else if (normCat.includes('apparel') || normCat.includes('shoe') || normCat.includes('clothing')) {
    return 15.0;
  } else if (normCat.includes('sports') || normCat.includes('outdoor')) {
    return 5.0;
  } else if (normCat.includes('home') || normCat.includes('kitchen')) {
    return 4.0;
  } else if (normCat.includes('beauty') || normCat.includes('personal')) {
    return 5.0;
  }
  return 3.5;
}

/**
 * Validates Landed COGS against target 18%–35% of Retail ASP guardrails (Section 4.1).
 */
export function validateLandedCogsGuardrail(cogsTotal: number, retailPrice: number): {
  isWithinGuardrail: boolean;
  cogsRatioPct: number;
  warningMessage?: string;
} {
  const cogsRatioPct = retailPrice > 0 ? (cogsTotal / retailPrice) * 100 : 0;
  if (cogsRatioPct < 18 || cogsRatioPct > 35) {
    return {
      isWithinGuardrail: false,
      cogsRatioPct: Number(cogsRatioPct.toFixed(1)),
      warningMessage: `⚠ COGS assumption (${cogsRatioPct.toFixed(1)}% of ASP) is outside typical 18%–35% range. Verify supplier quote.`
    };
  }
  return {
    isWithinGuardrail: true,
    cogsRatioPct: Number(cogsRatioPct.toFixed(1))
  };
}

/**
 * Evaluates unit economics scenario.
 */
export function evaluateScenario(
  assumptions: UnitEconomicsAssumptions,
  scenarioType: 'conservative' | 'base' | 'optimistic'
): ScenarioResult {
  // Normalize prices if passed in un-divided cents (e.g. 2550 cents instead of 25.50)
  // Only normalize if retailPrice > 200 and COGS is between 50 and 1000 cents (indicating cents payload)
  const isCentPayload = assumptions.retailPrice > 200 && assumptions.cogsFOB > 50 && assumptions.cogsFOB < 1000;
  const normRetailPrice = isCentPayload ? assumptions.retailPrice / 100 : assumptions.retailPrice;
  const normCogsFOB = isCentPayload ? assumptions.cogsFOB / 100 : assumptions.cogsFOB;

  let priceMultiplier = 1.0;
  let cogsMultiplier = 1.0;
  let freightMultiplier = 1.0;
  let conversionMultiplier = 1.0;
  let returnMultiplier = 1.0;

  if (scenarioType === 'conservative') {
    priceMultiplier = 0.92;
    cogsMultiplier = 1.08;
    freightMultiplier = 1.15;
    conversionMultiplier = 0.85;
    returnMultiplier = 1.25;
  } else if (scenarioType === 'optimistic') {
    priceMultiplier = 1.05;
    cogsMultiplier = 0.95;
    freightMultiplier = 0.90;
    conversionMultiplier = 1.15;
    returnMultiplier = 0.80;
  }

  const effectivePrice = Math.round(normRetailPrice * (1 - assumptions.discountOrCouponPct / 100) * priceMultiplier * 100) / 100;

  // Sourcing & Production
  const adjustedCogs = normCogsFOB * cogsMultiplier;
  const defectWaste = adjustedCogs * (assumptions.defectScrapAllowancePct / 100);
  const cogsTotal = Math.round((adjustedCogs + assumptions.inspectionRatePerUnit + assumptions.packagingCost + assumptions.prepFee + defectWaste) * 100) / 100;

  // Logistics & Inbound
  const adjustedFreightRate = assumptions.inboundShippingRatePerLb * freightMultiplier;
  const freightTotal = assumptions.weightLbs * adjustedFreightRate;
  const dutyCost = adjustedCogs * (assumptions.dutyTariffPct / 100);
  const inboundPlacement = assumptions.inboundPlacementFee || 0.30;
  const logisticsTotal = Math.round((freightTotal + dutyCost + inboundPlacement) * 100) / 100;

  // Amazon Fees (Category referral + Pick/Pack + Storage)
  let referralFeeAmount = 0;
  if (assumptions.referralFeePct !== undefined && assumptions.referralFeePct > 0) {
    const minFee = (assumptions.marketplace || '').toUpperCase() === 'UK' ? 0.25 : (assumptions.marketplace || '').toUpperCase() === 'DE' ? 0.30 : (assumptions.marketplace || '').toUpperCase() === 'CA' ? 0.40 : 0.30;
    referralFeeAmount = Math.max(minFee, effectivePrice * (assumptions.referralFeePct / 100));
  } else {
    referralFeeAmount = calculateCategoryReferralFee(effectivePrice, assumptions.category, assumptions.marketplace).fee;
  }

  const { fee: fbaFulfillmentFeeAmount, tierName: sizeTierName, dimWeightLbs, billableWeightLbs } = calculateFbaPickPackFee(assumptions.weightLbs, assumptions.dimensions, assumptions.marketplace);

  const calculatedStorageFee = calculateMonthlyStorageFee(assumptions.dimensions, assumptions.isPeakStorageSeason || false, assumptions.marketplace);
  const storageFeeAmount = assumptions.monthlyStorageFeePerUnit > 0 && !assumptions.isPeakStorageSeason
    ? assumptions.monthlyStorageFeePerUnit
    : calculatedStorageFee;

  const amazonFeesTotal = Math.round((referralFeeAmount + fbaFulfillmentFeeAmount + storageFeeAmount + assumptions.removalDisposalBufferPerUnit) * 100) / 100;

  // PPC & Advertising
  const convRate = Math.max(1, assumptions.targetConversionRatePct * conversionMultiplier);
  const clicksPerOrder = 100 / convRate;
  const derivedPpcCost = clicksPerOrder * assumptions.targetPpcCpc;
  const ppcCostTotal = Math.round(Math.min(effectivePrice * 0.45, derivedPpcCost) * 100) / 100;

  // Returns & Refunds Loss: Return Loss = (FBA Fee + Processing Fee + 20% COGS) * Return Rate
  const returnRatePct = assumptions.returnRatePct !== undefined ? assumptions.returnRatePct : getCategoryReturnRatePct(assumptions.category);
  const effectiveReturnRate = returnRatePct * returnMultiplier;
  const returnLossPerUnit = (fbaFulfillmentFeeAmount + assumptions.returnProcessingCost + 0.20 * cogsTotal) * (effectiveReturnRate / 100);
  const returnsCostTotal = Math.round(returnLossPerUnit * 100) / 100;

  // Financing Cost
  const landedUnitCost = cogsTotal + logisticsTotal;
  const financingCostPerUnit = (landedUnitCost * (assumptions.inventoryFinancingInterestPct / 100) * (3 / 12));
  const financingCostTotal = Math.round(financingCostPerUnit * 100) / 100;

  const totalCostPerUnit = Math.round((cogsTotal + logisticsTotal + amazonFeesTotal + ppcCostTotal + returnsCostTotal + financingCostTotal) * 100) / 100;
  const contributionProfitPerUnit = Math.round((effectivePrice - totalCostPerUnit) * 100) / 100;

  const unclampedMarginPct = effectivePrice > 0 ? Math.round((contributionProfitPerUnit / effectivePrice) * 1000) / 10 : 0;
  const unclampedRoiPct = landedUnitCost > 0 ? Math.round((contributionProfitPerUnit / landedUnitCost) * 1000) / 10 : 0;

  // Realism Clamping (18% - 45% net margin band, max 55%. 75% - 180% ROI band, max 250%)
  let marginViabilityStatus: 'Healthy' | 'Conservative' | 'High Risk / Unviable' = 'Healthy';
  if (unclampedMarginPct < 18 || unclampedMarginPct > 55 || contributionProfitPerUnit <= 0) {
    marginViabilityStatus = 'High Risk / Unviable';
  } else if (unclampedMarginPct < 20) {
    marginViabilityStatus = 'Conservative';
  }

  const isRoiAnomalous = unclampedRoiPct > 250 || unclampedRoiPct < 0;

  const marginPct = Math.max(-100, Math.min(55, unclampedMarginPct));
  const roiPct = Math.max(-100, Math.min(250, unclampedRoiPct));

  // Landed COGS Guardrail warning
  const cogsGuardrail = validateLandedCogsGuardrail(cogsTotal, effectivePrice);

  // Break-even Analysis
  const fixedPerUnit = cogsTotal + logisticsTotal + referralFeeAmount + fbaFulfillmentFeeAmount + assumptions.monthlyStorageFeePerUnit;
  const breakEvenSellingPrice = Math.round((fixedPerUnit / (1 - 0.15)) * 100) / 100;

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
    referralFeeAmount,
    fbaFulfillmentFeeAmount,
    storageFeeAmount,
    dimWeightLbs,
    billableWeightLbs,
    sizeTierName,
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
    cogsGuardrailWarning: cogsGuardrail.warningMessage,
    unclampedMarginPct,
    unclampedRoiPct
  };
}

/**
 * Generates full Unit Economics Analysis with sensitivity analysis.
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

  const cogsGuardrail = validateLandedCogsGuardrail(base.cogsTotal, base.effectivePrice);

  return {
    scenarios: { conservative, base, optimistic },
    sensitivityDrivers,
    feeScheduleVersion: FEE_SCHEDULE_VERSION,
    cogsGuardrailWarning: cogsGuardrail.warningMessage,
    timestamp: Date.now()
  };
}
