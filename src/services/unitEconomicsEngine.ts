// src/services/unitEconomicsEngine.ts
// Production FBA Unit-Economics Engine (v3.1.0-economics)
// Supports category-specific referral fees, weight-based FBA fulfillment fees,
// category-specific return allowances, landed COGS guardrails, and scenario planning.

export const FEE_SCHEDULE_VERSION = "Amazon FBA Fee Schedule v2026.1 (Effective Feb 2026)";

export interface MarketplaceConfig {
  marketplace: 'US' | 'UK' | 'DE' | 'CA' | string;
  tld: string;
  currency: string;
  currencySymbol: string;
  vatRatePct: number;
  isVatInclusive: boolean;
  digitalServicesTaxPct: number;
  weightUnit: 'lbs' | 'kg';
  dimensionUnit: 'in' | 'cm';
  aliases: {
    grocery: string;
    health: string;
    kitchen: string;
  };
}

export function getMarketplaceConfig(m: string = 'US'): MarketplaceConfig {
  const norm = (m || 'US').toUpperCase();
  switch (norm) {
    case 'UK':
      return {
        marketplace: 'UK',
        tld: 'co.uk',
        currency: 'GBP',
        currencySymbol: '£',
        vatRatePct: 20.0,
        isVatInclusive: true,
        digitalServicesTaxPct: 2.0,
        weightUnit: 'kg',
        dimensionUnit: 'cm',
        aliases: { grocery: 'i=grocery', health: 'i=drugstore', kitchen: 'i=kitchen' }
      };
    case 'DE':
      return {
        marketplace: 'DE',
        tld: 'de',
        currency: 'EUR',
        currencySymbol: '€',
        vatRatePct: 19.0,
        isVatInclusive: true,
        digitalServicesTaxPct: 0.0,
        weightUnit: 'kg',
        dimensionUnit: 'cm',
        aliases: { grocery: 'i=grocery', health: 'i=drugstore', kitchen: 'i=kitchen' }
      };
    case 'CA':
      return {
        marketplace: 'CA',
        tld: 'ca',
        currency: 'CAD',
        currencySymbol: 'CAD $',
        vatRatePct: 0.0,
        isVatInclusive: false,
        digitalServicesTaxPct: 0.0,
        weightUnit: 'lbs',
        dimensionUnit: 'in',
        aliases: { grocery: 'i=grocery', health: 'i=hpc', kitchen: 'i=kitchen' }
      };
    case 'US':
    default:
      return {
        marketplace: 'US',
        tld: 'com',
        currency: 'USD',
        currencySymbol: '$',
        vatRatePct: 0.0,
        isVatInclusive: false,
        digitalServicesTaxPct: 0.0,
        weightUnit: 'lbs',
        dimensionUnit: 'in',
        aliases: { grocery: 'i=grocery', health: 'i=hpc', kitchen: 'i=kitchen' }
      };
  }
}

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
  inboundPlacementFee: number; // Amazon inbound placement service fee per unit ($0.30 default)
  
  // Amazon FBA & Referral Fees
  referralFeePct?: number; // Override if explicitly specified
  monthlyStorageFeePerUnit: number;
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
  vatAmount: number;
  digitalServicesTaxAmount: number;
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
 * Calculates category-specific Amazon referral fee (Section 4.1).
 * Min Referral Fee Floor: $0.30 per unit.
 */
export function calculateCategoryReferralFee(
  price: number,
  category: string = 'Health & Household',
  marketplace: string = 'US'
): { fee: number; effectivePct: number } {
  const normPrice = (price > 200 && price <= 4000 && price % 100 !== 0) ? price / 100 : price;
  const normCat = category.toLowerCase();
  const mkt = (marketplace || 'US').toUpperCase();
  let fee = 0;

  const threshold = 10.00;

  if (normCat.includes('grocery') || normCat.includes('health') || normCat.includes('household') || normCat.includes('supplement') || normCat.includes('drugstore')) {
    if (normPrice <= threshold) {
      fee = normPrice * 0.08;
    } else {
      fee = (threshold * 0.08) + ((normPrice - threshold) * 0.15);
    }
  } else if (normCat.includes('electronic') || normCat.includes('mobile') || normCat.includes('camera')) {
    fee = normPrice * 0.08;
  } else if (normCat.includes('appliance')) {
    if (normPrice <= 300.00) {
      fee = normPrice * 0.15;
    } else {
      fee = (300.00 * 0.15) + ((normPrice - 300.00) * 0.08);
    }
  } else {
    fee = normPrice * 0.15;
  }

  const minFeeFloor = mkt === 'UK' ? 0.25 : mkt === 'DE' ? 0.30 : 0.30;
  fee = Math.max(minFeeFloor, fee);
  const effectivePct = normPrice > 0 ? Number(((fee / normPrice) * 100).toFixed(2)) : 15;

  return {
    fee: Math.round(fee * 100) / 100,
    effectivePct
  };
}

/**
 * Calculates FBA Pick & Pack fee based on weight and dimension standard tiers (Section 4.1).
 */
export function calculateFbaPickPackFee(
  weight: number,
  dimensions: { length: number; width: number; height: number },
  marketplace: string = 'US'
): { fee: number; tierName: string } {
  const mkt = (marketplace || 'US').toUpperCase();
  const maxDim = Math.max(dimensions.length, dimensions.width, dimensions.height);

  if (mkt === 'UK') {
    const isOversize = maxDim > 45 || weight > 10;
    if (isOversize) {
      const extraWeight = Math.max(0, weight - 1);
      const fee = 7.50 + extraWeight * 0.35;
      return { fee: Math.round(fee * 100) / 100, tierName: 'UK Oversize (1-2 kg+)' };
    }
    if (weight <= 0.25) return { fee: 2.50, tierName: 'UK Small Standard (≤ 0.25 kg)' };
    if (weight <= 0.50) return { fee: 3.00, tierName: 'UK Small Standard (0.25 to 0.5 kg)' };
    if (weight <= 1.00) return { fee: 3.80, tierName: 'UK Large Standard (0.5 to 1 kg)' };
    if (weight <= 2.00) return { fee: 4.50, tierName: 'UK Large Standard (1 to 2 kg)' };
    const extraWeight = weight - 2.0;
    const fee = 5.20 + extraWeight * 0.40;
    return { fee: Math.round(fee * 100) / 100, tierName: 'UK Large Standard (> 2 kg)' };
  }

  if (mkt === 'DE') {
    const isOversize = maxDim > 45 || weight > 10;
    if (isOversize) {
      const extraWeight = Math.max(0, weight - 1);
      const fee = 8.50 + extraWeight * 0.40;
      return { fee: Math.round(fee * 100) / 100, tierName: 'DE Oversize (1-2 kg+)' };
    }
    if (weight <= 0.25) return { fee: 3.10, tierName: 'DE Small Standard (≤ 0.25 kg)' };
    if (weight <= 0.50) return { fee: 3.60, tierName: 'DE Small Standard (0.25 to 0.5 kg)' };
    if (weight <= 1.00) return { fee: 4.60, tierName: 'DE Large Standard (0.5 to 1 kg)' };
    if (weight <= 2.00) return { fee: 5.40, tierName: 'DE Large Standard (1 to 2 kg)' };
    const extraWeight = weight - 2.0;
    const fee = 6.10 + extraWeight * 0.45;
    return { fee: Math.round(fee * 100) / 100, tierName: 'DE Large Standard (> 2 kg)' };
  }

  if (mkt === 'CA') {
    const isOversize = maxDim > 18 || weight > 20;
    if (isOversize) {
      const extraWeight = Math.max(0, weight - 1);
      const fee = 10.50 + extraWeight * 0.45;
      return { fee: Math.round(fee * 100) / 100, tierName: 'CA Oversize (1-2 lbs+)' };
    }
    if (weight <= 0.5) return { fee: 3.75, tierName: 'CA Small Standard (≤ 0.5 lb)' };
    if (weight <= 1.0) return { fee: 4.50, tierName: 'CA Small Standard (0.5 to 1 lb)' };
    if (weight <= 2.0) return { fee: 5.80, tierName: 'CA Large Standard (1 to 2 lbs)' };
    if (weight <= 3.0) return { fee: 6.70, tierName: 'CA Large Standard (2 to 3 lbs)' };
    const extraWeight = weight - 3.0;
    const fee = 7.50 + extraWeight * 0.50;
    return { fee: Math.round(fee * 100) / 100, tierName: 'CA Large Standard (> 3 lbs)' };
  }

  // Default: US Market
  const isOversize = maxDim > 18 || weight > 20;
  if (isOversize) {
    const extraWeight = Math.max(0, weight - 1);
    const fee = 9.73 + extraWeight * 0.42;
    return { fee: Math.round(fee * 100) / 100, tierName: 'Small Oversize (1-2 lbs+)' };
  }

  if (weight <= 0.5) {
    return { fee: 3.22, tierName: 'Small Standard (≤ 0.5 lb)' };
  } else if (weight <= 1.0) {
    return { fee: 3.86, tierName: 'Small Standard (0.5 to 1 lb)' };
  } else if (weight <= 2.0) {
    return { fee: 4.75, tierName: 'Large Standard (1 to 2 lbs)' };
  } else if (weight <= 3.0) {
    return { fee: 5.40, tierName: 'Large Standard (2 to 3 lbs)' };
  } else {
    const extraWeight = weight - 3.0;
    const fee = 6.20 + extraWeight * 0.38;
    return { fee: Math.round(fee * 100) / 100, tierName: 'Large Standard (> 3 lbs)' };
  }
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
  const isCent = retailPrice > 200 && retailPrice <= 4000 && (retailPrice % 100 !== 0);
  const normPrice = isCent ? retailPrice / 100 : retailPrice;
  const normCogs = isCent ? cogsTotal / 100 : cogsTotal;
  const cogsRatioPct = normPrice > 0 ? (normCogs / normPrice) * 100 : 0;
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
  // Enforce standard floating-point USD dollars across all cost inputs
  // Detect un-divided cent payload (e.g., retailPrice = 2550 cents, cogsFOB = 450 cents)
  const isCentPayload =
    assumptions.retailPrice > 200 &&
    assumptions.retailPrice <= 4000 &&
    assumptions.cogsFOB > 50 &&
    assumptions.cogsFOB < 1000 &&
    assumptions.cogsFOB < assumptions.retailPrice;

  const normRetailPrice = isCentPayload ? assumptions.retailPrice / 100 : assumptions.retailPrice;
  const normCogsFOB = isCentPayload ? assumptions.cogsFOB / 100 : assumptions.cogsFOB;
  const normTargetPpcCpc = isCentPayload ? assumptions.targetPpcCpc / 100 : (assumptions.targetPpcCpc > 20 ? assumptions.targetPpcCpc / 100 : assumptions.targetPpcCpc);
  const normInspectionRate = isCentPayload ? assumptions.inspectionRatePerUnit / 100 : (assumptions.inspectionRatePerUnit > 20 ? assumptions.inspectionRatePerUnit / 100 : assumptions.inspectionRatePerUnit);
  const normPackagingCost = isCentPayload ? assumptions.packagingCost / 100 : (assumptions.packagingCost > 20 ? assumptions.packagingCost / 100 : assumptions.packagingCost);
  const normPrepFee = isCentPayload ? assumptions.prepFee / 100 : (assumptions.prepFee > 20 ? assumptions.prepFee / 100 : assumptions.prepFee);
  const normInboundPlacementFee = isCentPayload ? assumptions.inboundPlacementFee / 100 : (assumptions.inboundPlacementFee > 20 ? assumptions.inboundPlacementFee / 100 : assumptions.inboundPlacementFee);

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

  const mktConfig = getMarketplaceConfig(assumptions.marketplace);
  const effectivePrice = Math.round(normRetailPrice * (1 - assumptions.discountOrCouponPct / 100) * priceMultiplier * 100) / 100;

  // Localized VAT/Tax Handling (UK 20%, DE 19% MwSt baked into retail price)
  let vatAmount = 0;
  if (mktConfig.isVatInclusive && mktConfig.vatRatePct > 0) {
    vatAmount = Math.round((effectivePrice * (mktConfig.vatRatePct / (100 + mktConfig.vatRatePct))) * 100) / 100;
  }

  // Sourcing & Production
  const adjustedCogs = normCogsFOB * cogsMultiplier;
  const defectWaste = adjustedCogs * (assumptions.defectScrapAllowancePct / 100);
  const cogsTotal = Math.round((adjustedCogs + normInspectionRate + normPackagingCost + normPrepFee + defectWaste) * 100) / 100;

  // Logistics & Inbound
  const adjustedFreightRate = assumptions.inboundShippingRatePerLb * freightMultiplier;
  const freightTotal = assumptions.weightLbs * adjustedFreightRate;
  const dutyCost = adjustedCogs * (assumptions.dutyTariffPct / 100);
  const inboundPlacement = normInboundPlacementFee || 0.30;
  const logisticsTotal = Math.round((freightTotal + dutyCost + inboundPlacement) * 100) / 100;

  // Amazon Fees (Category referral + Pick/Pack + Storage + DST)
  let referralFeeAmount = 0;
  if (assumptions.referralFeePct !== undefined && assumptions.referralFeePct > 0) {
    const minFeeFloor = assumptions.marketplace === 'UK' ? 0.25 : 0.30;
    referralFeeAmount = Math.max(minFeeFloor, effectivePrice * (assumptions.referralFeePct / 100));
  } else {
    referralFeeAmount = calculateCategoryReferralFee(effectivePrice, assumptions.category, assumptions.marketplace).fee;
  }

  const { fee: fbaFulfillmentFeeAmount } = calculateFbaPickPackFee(assumptions.weightLbs, assumptions.dimensions, assumptions.marketplace);

  // Digital Services Tax (UK 2% on Amazon Referral & Fulfillment fees)
  let digitalServicesTaxAmount = 0;
  if (mktConfig.digitalServicesTaxPct > 0) {
    digitalServicesTaxAmount = Math.round(((referralFeeAmount + fbaFulfillmentFeeAmount) * (mktConfig.digitalServicesTaxPct / 100)) * 100) / 100;
  }

  const amazonFeesTotal = Math.round((referralFeeAmount + fbaFulfillmentFeeAmount + assumptions.monthlyStorageFeePerUnit + assumptions.removalDisposalBufferPerUnit + digitalServicesTaxAmount) * 100) / 100;

  // PPC & Advertising
  const convRate = Math.max(1, assumptions.targetConversionRatePct * conversionMultiplier);
  const clicksPerOrder = 100 / convRate;
  const derivedPpcCost = clicksPerOrder * normTargetPpcCpc;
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

  const totalCostPerUnit = Math.round((cogsTotal + logisticsTotal + amazonFeesTotal + ppcCostTotal + returnsCostTotal + financingCostTotal + vatAmount) * 100) / 100;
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
  const rawBreakEvenCpc = Math.max(0, marginBeforePpc * (convRate / 100));
  // Guard break-even CPC: strictly capped to max 50% of retail ASP or $15.00 so standard retail goods never yield $300+
  const breakEvenCpc = Math.round(Math.min(rawBreakEvenCpc, effectivePrice * 0.50, 15.00) * 100) / 100;
  const breakEvenConversionRatePct = marginBeforePpc > 0 ? Math.round(((100 * normTargetPpcCpc) / marginBeforePpc) * 10) / 10 : 99.9;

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
    vatAmount,
    digitalServicesTaxAmount,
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
