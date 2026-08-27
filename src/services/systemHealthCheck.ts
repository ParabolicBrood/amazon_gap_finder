/**
 * src/services/systemHealthCheck.ts
 * In-app Automated Health Check & Diagnostic Engine for Amazon Gap Finder.
 * Runs a silent synthetic test cycle:
 * Seeds test data -> calculates title gap score -> runs unit economics model -> verifies provenance tags -> asserts output correctness.
 */

import { calculateTitleGapScore, validateProvenanceMetadata, validateUnitEconomicsMath } from "./dataTruthValidator";
import { evaluateScenario } from "./unitEconomicsEngine";
import { sanitizeIngestedRow, sanitizeText } from "./dataSanitizer";
import { createProvenancedMetric } from "./provenanceEngine";

export interface SystemHealthCheckReport {
  status: 'HEALTHY' | 'DEGRADED';
  timestamp: string;
  passedChecks: number;
  failedChecks: string[];
}

export async function runSystemHealthCheck(): Promise<SystemHealthCheckReport> {
  const failedChecks: string[] = [];
  let passedChecks = 0;

  try {
    // Check 1: Data Sanitization Engine
    const dirtyText = "<b>Ergonomic Garlic Press</b> &amp; Slicer<script>alert(1)</script>";
    const cleanedText = sanitizeText(dirtyText);
    if (cleanedText === "Ergonomic Garlic Press & Slicer alert(1)") {
      passedChecks++;
    } else {
      failedChecks.push(`Sanitizer failed text cleaning output: "${cleanedText}"`);
    }

    // Check 2: Row Ingestion & Outlier Clamping
    const rawRow = { title: "Test Product", price: "$29.999", netMargin: 120 };
    const cleanRow = sanitizeIngestedRow(rawRow) as Record<string, any>;
    if (cleanRow.price === 30 && cleanRow.netMargin === 100) {
      passedChecks++;
    } else {
      failedChecks.push(`Sanitizer failed row ingestion clamping: price=${cleanRow.price}, margin=${cleanRow.netMargin}`);
    }

    // Check 3: Title Gap Calculation Substring vs Normalized Token
    const gapResult = calculateTitleGapScore("garlic press stainless steel", [
      "Stainless Steel Garlic Press with Cleaning Brush",
      "Professional Garlic Press Stainless Steel Heavy Duty"
    ]);
    if (gapResult.exactMatchesCount === 1 && gapResult.normalizedMatchesCount === 2) {
      passedChecks++;
    } else {
      failedChecks.push(`Title Gap engine discrepancy: exact=${gapResult.exactMatchesCount}, normalized=${gapResult.normalizedMatchesCount}`);
    }

    // Check 4: Unit Economics Calculation Identity
    const scenario = evaluateScenario({
      productTitle: "Synthetic Health Check Product",
      category: "Home & Kitchen",
      marketplace: "US",
      currency: "USD",
      retailPrice: 30.00,
      discountOrCouponPct: 0,
      cogsFOB: 5.00,
      inspectionRatePerUnit: 0,
      defectScrapAllowancePct: 0,
      packagingCost: 0,
      prepFee: 0,
      weightLbs: 1.0,
      dimensions: { length: 6, width: 2, height: 1 },
      inboundShippingRatePerLb: 1.00,
      dutyTariffPct: 0,
      inboundPlacementFee: 0,
      referralFeePct: 15,
      monthlyStorageFeePerUnit: 0,
      removalDisposalBufferPerUnit: 0,
      returnRatePct: 0,
      returnProcessingCost: 0,
      targetPpcCpc: 1.00,
      targetConversionRatePct: 10,
      targetTacosPct: 10,
      inventoryFinancingInterestPct: 0,
      initialOrderQty: 100,
      monthlySalesVolume: 100,
      sourceLabel: "Synthetic Health Check",
      freshnessTimestamp: Date.now(),
      confidence: "High"
    }, "base");

    const mathCheck = validateUnitEconomicsMath({
      sellingPrice: scenario.effectivePrice,
      fbaFees: scenario.amazonFeesTotal,
      referralFee: 0, // included in amazonFeesTotal above
      cogs: scenario.cogsTotal,
      shipping: scenario.logisticsTotal,
      adSpend: scenario.ppcCostTotal,
      statedContributionProfit: scenario.contributionProfitPerUnit,
      statedNetMarginPct: scenario.marginPct,
      isDemoData: false,
      ipRiskFlagged: false,
      complianceGatesComplete: true
    });

    if (mathCheck.isValidMath) {
      passedChecks++;
    } else {
      failedChecks.push(`Unit Economics math identity mismatch: variance=${mathCheck.variance}`);
    }

    // Check 5: Provenance Metadata & Authority Claims Enforcement
    const metric = createProvenancedMetric(25000, 'modeled-heuristic', 'Gap Finder Model v2');
    const provValidation = validateProvenanceMetadata(metric.provenance);
    if (provValidation.isValid) {
      passedChecks++;
    } else {
      failedChecks.push(`Provenance validation failed: ${provValidation.errors.join(', ')}`);
    }

  } catch (err: any) {
    failedChecks.push(`Unhandled Health Check Exception: ${err?.message || String(err)}`);
  }

  const status = failedChecks.length === 0 ? 'HEALTHY' : 'DEGRADED';
  return {
    status,
    timestamp: new Date().toISOString(),
    passedChecks,
    failedChecks
  };
}
