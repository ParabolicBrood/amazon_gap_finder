import { NicheOpportunity, CompetitorAudit } from "../types";
import { SEED_NICHES } from "../data/seedNiches";
import { generateCategoryAwareAudit } from "./reviewDefectMiningEngine";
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
    console.warn("AI Niche Scan API error, generating local dynamic opportunity synthesis:", err);
    return generateFallbackNiches(params.query, params.category);
  }
}

export async function auditCompetitorAI(params: {
  asinOrTitle: string;
  category?: string;
}): Promise<CompetitorAudit> {
  try {
    const response = await fetch("/api/audit-competitor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
    });

    if (!response.ok) {
      throw new Error(`HTTP error ${response.status}`);
    }

    const json = await response.json();
    if (json.success && json.data) {
      return json.data;
    }
    if (json.targetProduct) {
      return json as CompetitorAudit;
    }
    throw new Error("Invalid competitor audit response");
  } catch (err) {
    console.warn("Competitor audit API error, generating synthesized teardown:", err);
    return generateFallbackAudit(params.asinOrTitle, params.category);
  }
}

function generateFallbackNiches(query: string, category?: string): NicheOpportunity[] {
  const cleanQ = query.trim().toLowerCase();
  const matched = SEED_NICHES.filter(
    (n) =>
      n.title.toLowerCase().includes(cleanQ) ||
      n.summary.toLowerCase().includes(cleanQ) ||
      n.category.toLowerCase().includes(cleanQ) ||
      (category && category !== "All" && n.category === category)
  );

  if (matched.length >= 2) {
    return matched;
  }

  const synthetic = generateDynamicNicheDossier(query, category);

  return [synthetic, ...SEED_NICHES.slice(0, 2)];
}

function generateFallbackAudit(asinOrTitle: string, category?: string): CompetitorAudit {
  return generateCategoryAwareAudit(asinOrTitle, category);
}
