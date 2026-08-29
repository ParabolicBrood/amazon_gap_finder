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
    console.warn("AI Niche Scan API error, generating local dynamic opportunity synthesis:", err);
    return generateFallbackNiches(params.query, params.category);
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

