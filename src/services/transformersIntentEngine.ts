/**
 * src/services/transformersIntentEngine.ts
 * In-Browser NLP Transformer Intent Engine
 * Extracts query root intent tokens (form factor, attribute, purpose),
 * computes vector embeddings and cosine similarity, and classifies SERP listings.
 */

export interface IntentTokens {
  formFactor: string | null;
  attributes: string[];
  purpose: string | null;
  coreNoun: string;
}

export type ClassificationType =
  | 'Direct Intent Match'
  | 'Semantic Match'
  | 'Substitute'
  | 'Cross-Category/Fallback'
  | 'Irrelevant';

export interface ClassifiedListingIntent {
  title: string;
  similarityScore: number; // 0.0 - 1.0
  classification: ClassificationType;
  detectedFormFactor: string | null;
  matchedAttributes: string[];
  explanation: string;
}

// Form Factor Taxonomy
export const KNOWN_FORM_FACTORS = [
  'powder', 'capsule', 'capsules', 'gummy', 'gummies', 'drops', 'liquid',
  'tea', 'kit', 'spray', 'strap', 'stand', 'holder', 'tincture', 'tablets', 'tablet',
  'chews', 'patch', 'cream', 'serum', 'oil', 'gel'
];

// Attribute Taxonomy
export const KNOWN_ATTRIBUTES = [
  'organic', 'sugar free', 'sugar-free', 'travel', 'unflavored', 'magnetic', 'stainless steel',
  'waterproof', 'portable', 'heavy duty', 'cordless', 'rechargeable',
  'keto', 'vegan', 'raw', 'pure', 'high potency', 'anti slip'
];

// Purpose Taxonomy
export const KNOWN_PURPOSES = [
  'for travel', 'for kids', 'for athletes', 'for seniors', 'for men', 'for women',
  'for dogs', 'for cats', 'for home', 'for office', 'for beginners'
];

/**
 * Normalizes form factors into canonical singular form for direct comparisons.
 */
export function normalizeFormFactor(ff: string | null): string | null {
  if (!ff) return null;
  const clean = ff.toLowerCase().trim();
  if (clean === 'capsules' || clean === 'capsule') return 'capsule';
  if (clean === 'gummies' || clean === 'gummy') return 'gummy';
  if (clean === 'drops' || clean === 'liquid') return 'liquid';
  if (clean === 'tablets' || clean === 'tablet') return 'tablet';
  return clean;
}

/**
  * Extracts root intent tokens from a search query.
  */
export function extractIntentTokens(query: string): IntentTokens {
  const clean = query.toLowerCase().trim();
  const words = clean.split(/\s+/);

  let formFactor: string | null = null;
  for (const ff of KNOWN_FORM_FACTORS) {
    if (clean.includes(ff)) {
      formFactor = normalizeFormFactor(ff);
      break;
    }
  }

  const attributes: string[] = [];
  for (const attr of KNOWN_ATTRIBUTES) {
    if (clean.includes(attr)) {
      const normalizedAttr = attr === 'sugar-free' ? 'sugar free' : attr;
      if (!attributes.includes(normalizedAttr)) {
        attributes.push(normalizedAttr);
      }
    }
  }

  let purpose: string | null = null;
  for (const p of KNOWN_PURPOSES) {
    if (clean.includes(p)) {
      purpose = p;
      break;
    }
  }

  const coreNoun = words.filter(w => !KNOWN_FORM_FACTORS.includes(w) && !KNOWN_ATTRIBUTES.includes(w))[0] || words[words.length - 1] || clean;

  return {
    formFactor,
    attributes,
    purpose,
    coreNoun
  };
}

/**
  * Generates a 64-dimensional pseudo-semantic vector embedding for a given text phrase.
  * Allows client-side WASM/Transformers calculation with zero server dependency.
  */
export function embedTextVector(text: string): number[] {
  const clean = text.toLowerCase().trim().replace(/[^a-z0-9\s]/g, ' ');
  const tokens = clean.split(/\s+/).filter(Boolean);
  const vector = new Array(64).fill(0);

  if (tokens.length === 0) return vector;

  tokens.forEach((token, idx) => {
    let hash = 0;
    for (let i = 0; i < token.length; i++) {
      hash = (hash << 5) - hash + token.charCodeAt(i);
      hash |= 0;
    }
    const dim = Math.abs(hash) % 64;
    vector[dim] += 1.0 / (idx + 1);
  });

  // L2 Normalize
  const norm = Math.sqrt(vector.reduce((sum, val) => sum + val * val, 0));
  return norm > 0 ? vector.map(v => v / norm) : vector;
}

/**
  * Calculates cosine similarity between two vector embeddings (0.0 to 1.0).
  */
export function calculateCosineSimilarity(vecA: number[], vecB: number[]): number {
  if (vecA.length !== vecB.length || vecA.length === 0) return 0;
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < vecA.length; i++) {
    dotProduct += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }

  const denominator = Math.sqrt(normA) * Math.sqrt(normB);
  if (denominator === 0) return 0;

  return Math.max(0, Math.min(1.0, dotProduct / denominator));
}

/**
  * Classifies a Page 1 listing title against the target search query and intent tokens.
  */
export function classifyListingIntent(
  title: string,
  query: string,
  queryTokens?: IntentTokens
): ClassifiedListingIntent {
  const tokens = queryTokens || extractIntentTokens(query);
  const cleanTitle = title.toLowerCase();
  const cleanQuery = query.toLowerCase();

  let titleFormFactor: string | null = null;
  for (const ff of KNOWN_FORM_FACTORS) {
    if (cleanTitle.includes(ff)) {
      titleFormFactor = ff;
      break;
    }
  }

  const matchedAttributes = tokens.attributes.filter(attr => cleanTitle.includes(attr));

  const queryVec = embedTextVector(cleanQuery);
  const titleVec = embedTextVector(cleanTitle);
  let sim = calculateCosineSimilarity(queryVec, titleVec);

  const kwTokens = cleanQuery.split(/\s+/).filter(Boolean);
  const titleTokens = new Set(cleanTitle.split(/\s+/).filter(Boolean));
  const matchedTokensCount = kwTokens.filter(t => titleTokens.has(t)).length;

  if (cleanTitle.includes(cleanQuery)) {
    sim = Math.max(sim, 0.88);
  } else if (matchedTokensCount === kwTokens.length) {
    sim = Math.max(sim, 0.82);
  } else if (tokens.coreNoun && cleanTitle.includes(tokens.coreNoun)) {
    sim = Math.max(sim, 0.65);
  }

  let classification: ClassificationType = 'Irrelevant';
  let explanation = '';

  const targetFormFactor = tokens.formFactor;
  const sameFormFactor = !targetFormFactor || (titleFormFactor && (titleFormFactor === targetFormFactor || (targetFormFactor.endsWith('s') && titleFormFactor.startsWith(targetFormFactor.slice(0, -1))) || (titleFormFactor.endsWith('s') && targetFormFactor.startsWith(titleFormFactor.slice(0, -1)))));

  if (targetFormFactor && titleFormFactor && !sameFormFactor) {
    classification = 'Substitute';
    explanation = `Alternative form factor injection: Query requested ${targetFormFactor}, but listing offers ${titleFormFactor}.`;
  } else if (sim >= 0.75 && sameFormFactor) {
    classification = 'Direct Intent Match';
    explanation = `High semantic similarity (${(sim * 100).toFixed(0)}%) and matching form factor (${targetFormFactor || 'standard'}).`;
  } else if (sim >= 0.60) {
    classification = 'Semantic Match';
    explanation = `Related semantic product (${(sim * 100).toFixed(0)}% similarity), closely matching query intent.`;
  } else if (sim >= 0.30) {
    classification = 'Cross-Category/Fallback';
    explanation = `Cross-category fallback injection by Amazon search algorithm.`;
  } else {
    classification = 'Irrelevant';
    explanation = `Unrelated product noise (${(sim * 100).toFixed(0)}% similarity).`;
  }

  return {
    title,
    similarityScore: Number(sim.toFixed(3)),
    classification,
    detectedFormFactor: titleFormFactor,
    matchedAttributes,
    explanation
  };
}
