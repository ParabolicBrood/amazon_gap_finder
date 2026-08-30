import { NicheOpportunity, CompetitorAudit } from "../types";
import { SEED_NICHES } from "../data/seedNiches";
import { asinReverseAuditor } from "./asinReverseAuditor";
import { generateDynamicNicheDossier } from "./nicheOpportunityEngine";

export async function scanNicheAI(params: {
  query: string;
  category?: string;
  targetPriceRange?: string;
  minMargin?: string;
}): Promise<NicheOpportunity[]> {
  try {
    const response = await fetch("/api/scan-niche", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      throw new Error(`HTTP error ${response.status}`);
    }

    const json = await response.json();
    if (json.success && Array.isArray(json.data) && json.data.length > 0) {
      return json.data;
    }
    throw new Error("No data returned from AI");
  } catch (err) {
    console.warn("AI Niche Scan API error:", err);
    return [];
  }
}

export async function auditCompetitorAI(params: {
  asinOrTitle: string;
  category?: string;
}): Promise<CompetitorAudit & { status?: string; error?: string }> {
  try {
    const response = await fetch("/api/audit-competitor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    });

    const json = await response.json();
    if (json.data) {
      return json.data;
    }
    if (json.targetProduct) {
      return json as CompetitorAudit;
    }
    return await asinReverseAuditor(params.asinOrTitle, params.category);
  } catch (err) {
    return await asinReverseAuditor(params.asinOrTitle, params.category);
  }
}


