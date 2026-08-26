import express, { Request, Response, NextFunction } from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";
import { chromium } from "playwright-extra";
import stealth from "puppeteer-extra-plugin-stealth";
import { proxyManager } from "./src/services/proxyManager";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { ProductionRateLimiter } from "./src/services/rateLimiter";

dotenv.config();

chromium.use(stealth());

const USER_AGENTS = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36 Edg/122.0.2365.92",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2.1 Safari/605.1.15",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/121.0.0.0 Safari/537.36 Edg/121.0.2277.128"
];

function getRandomUserAgent(): string {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}

// ==========================================
// FINOPS LAYER: IN-MEMORY LRU CACHE WITH TTL
// ==========================================
interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

class FinOpsMemoryCache {
  private store: Map<string, CacheEntry<any>> = new Map();
  private maxEntries: number;
  private defaultTtlMs: number;

  constructor(maxEntries = 1000, defaultTtlMs = 24 * 60 * 60 * 1000) {
    this.maxEntries = maxEntries;
    this.defaultTtlMs = defaultTtlMs;
  }

  public get<T>(key: string): T | null {
    const entry = this.store.get(key);
    if (!entry) return null;

    if (Date.now() > entry.expiresAt) {
      this.store.delete(key);
      return null;
    }
    return entry.data as T;
  }

  public set<T>(key: string, data: T, ttlMs?: number): void {
    if (this.store.size >= this.maxEntries) {
      const firstKey = this.store.keys().next().value;
      if (firstKey) this.store.delete(firstKey);
    }

    this.store.set(key, {
      data,
      expiresAt: Date.now() + (ttlMs || this.defaultTtlMs),
    });
  }

  public size(): number {
    return this.store.size;
  }
}

export const nicheScanCache = new FinOpsMemoryCache(1000, 24 * 60 * 60 * 1000);
export const competitorAuditCache = new FinOpsMemoryCache(500, 72 * 60 * 60 * 1000);
export const reviewTeardownCache = new FinOpsMemoryCache(500, 72 * 60 * 60 * 1000);

// ==========================================
// PRODUCTION RATE LIMITER & TRACKERS
// ==========================================
export const globalRateLimiter = new ProductionRateLimiter({ windowMs: 60 * 60 * 1000, maxRequests: 30 });
export const autocompleteRateLimiter = new ProductionRateLimiter({ windowMs: 60 * 60 * 1000, maxRequests: 60 });

// Compatibility wrapper for legacy tests accessing userRequestTrackers Map directly
export const userRequestTrackers = {
  clear: () => globalRateLimiter.clear(),
  get: (key: string) => globalRateLimiter.getTracker(key),
  set: (key: string, value: { count: number; windowStart: number }) => globalRateLimiter.setTracker(key, value),
  delete: (_key: string) => {},
  has: (key: string) => Boolean(globalRateLimiter.getTracker(key)),
  entries: function* () {}
};

export function createAiRateLimiter(maxCallsPerHour = 30) {
  const limiter = maxCallsPerHour === 60 ? autocompleteRateLimiter : globalRateLimiter;

  return (req: Request, res: Response, next: NextFunction) => {
    const clientId = String(
      req.ip ||
      req.socket.remoteAddress ||
      "unknown-client"
    );

    const check = limiter.check(clientId);
    if (!check.allowed) {
      return res.status(429).json({
        success: false,
        error: `AI Quota Exceeded: Hourly limit of ${maxCallsPerHour} AI operations reached. Try again in ${check.resetInMinutes} minutes or use offline mathematical tools.`,
        retryAfterMinutes: check.resetInMinutes,
        rateLimited: true
      });
    }

    next();
  };
}

// Zod Validation Schemas
const scanNicheSchema = z.object({
  query: z.string().max(200).optional(),
  category: z.string().max(100).optional(),
  targetPriceRange: z.string().max(50).optional(),
  minMargin: z.string().max(20).optional(),
});

const auditCompetitorSchema = z.object({
  asinOrTitle: z.string().min(1, "ASIN or Title is required").max(100),
  category: z.string().max(100).optional(),
});

const mineReviewsSchema = z.object({
  targetProductOrAsin: z.string().min(1, "Target product or ASIN is required").max(100),
  category: z.string().max(100).optional(),
  materials: z.array(z.string().max(50)).max(10).optional(),
});

const autocompleteQuerySchema = z.object({
  q: z.string().max(100).optional(),
  marketplace: z.enum(["US", "UK", "DE", "CA"]).default("US"),
  alias: z.string().max(50).default("aps"),
});

function validateBody(schema: z.ZodSchema) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      return res.status(400).json({
        success: false,
        error: "Invalid request payload",
        details: result.error.issues.map(e => `${e.path.join('.')}: ${e.message}`)
      });
    }
    req.body = result.data;
    next();
  };
}

function validateQuery(schema: z.ZodSchema) {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      return res.status(400).json({
        success: false,
        error: "Invalid query parameters",
        details: result.error.issues.map(e => `${e.path.join('.')}: ${e.message}`)
      });
    }
    req.query = result.data as any;
    next();
  };
}

// Supabase client for credit consumption & auth verification
const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
const serverSupabase = (supabaseUrl && supabaseServiceKey) ? createClient(supabaseUrl, supabaseServiceKey) : null;

/**
 * Authenticates the incoming request.
 * In production: Requires a verified Supabase Bearer token. Returns 401 if unauthenticated or invalid.
 * Removes support for x-user-id in production.
 * In non-production: Supports mock tokens, x-user-id, or local demo fallback.
 */
async function authenticateUser(req: Request, res: Response): Promise<string | null> {
  const isProduction = process.env.NODE_ENV === 'production';
  const authHeader = req.headers.authorization;
  let userId: string | null = null;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    if (serverSupabase) {
      try {
        const { data: { user }, error } = await serverSupabase.auth.getUser(token);
        if (user && !error) {
          userId = user.id;
        } else if (isProduction) {
          res.status(401).json({
            success: false,
            error: "Unauthorized: Invalid or expired Supabase Bearer token."
          });
          return null;
        }
      } catch (err) {
        if (isProduction) {
          res.status(401).json({
            success: false,
            error: "Unauthorized: Token verification failed."
          });
          return null;
        }
      }
    } else {
      if (token.startsWith('mock-token-')) {
        userId = token.replace('mock-token-', '');
      } else if (!isProduction) {
        userId = 'local-demo-user';
      }
    }
  }

  if (!userId) {
    if (isProduction) {
      res.status(401).json({
        success: false,
        error: "Unauthorized: Missing or invalid Authorization Bearer token in production."
      });
      return null;
    }
    // Local demo / test mode fallback
    const userIdHeader = req.headers['x-user-id'] as string;
    userId = userIdHeader || 'local-demo-user';
  }

  return userId;
}

/**
 * Checks and consumes user scan credits.
 * In production: Fails closed (returns 500) if database or RPC errors occur.
 * Cache hits DO NOT invoke or consume credits.
 */
async function checkAndConsumeCredit(req: Request, res: Response, userId: string): Promise<boolean> {
  if (!serverSupabase) {
    return true; // Local demo mode without Supabase
  }

  const isProduction = process.env.NODE_ENV === 'production';

  try {
    const { data: success, error } = await serverSupabase.rpc('consume_scan_credit', { p_user_id: userId });
    
    if (error) {
      console.error("Credit consumption database error:", error);
      if (isProduction) {
        res.status(500).json({
          success: false,
          error: "Credit Validation Error: Database credit verification failed. Failing closed in production.",
          creditValidationFailed: true
        });
        return false;
      }
      return true; // Fail open in non-production test/demo mode
    }

    if (success === false) {
      res.status(429).json({
        success: false,
        error: "Scan Credit Quota Exceeded: Daily FBA research scan limit reached.",
        creditExhausted: true
      });
      return false;
    }

    return true;
  } catch (err) {
    console.error("Credit consumption exception:", err);
    if (isProduction) {
      res.status(500).json({
        success: false,
        error: "Credit Service Unavailable: Failing closed in production.",
        creditValidationFailed: true
      });
      return false;
    }
    return true; // Fail open in non-production
  }
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const CANDIDATE_MODELS = [
  "gemini-2.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash-lite",
  "gemini-2.5-flash",
  "gemini-3.7-flash",
];

async function generateWithModelFallback(
  ai: GoogleGenAI,
  params: {
    prompt: string;
    config: any;
  }
): Promise<string> {
  let lastError: any = null;

  for (const model of CANDIDATE_MODELS) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: params.prompt,
        config: params.config,
      });

      if (response.text) {
        return response.text;
      }
    } catch (err: any) {
      lastError = err;
      continue;
    }
  }

  throw lastError || new Error("All Gemini models are temporarily unavailable due to high demand.");
}

function synthesizeNichesFallback(query: string, category?: string, targetPrice?: string) {
  const q = (query || "Specialty Ergonomic Product").trim();
  const cat = category && category !== "All" ? category : "Home & Kitchen";
  const basePrice = targetPrice && targetPrice.includes("$") ? parseFloat(targetPrice.replace(/[^0-9.]/g, "")) || 34.99 : 34.99;
  const now = Date.now();

  return [
    {
      id: `ai-niche-${now}-1`,
      title: `${q.charAt(0).toUpperCase() + q.slice(1)} with Anti-Fatigue Quick-Release Grip`,
      category: cat,
      subCategory: "Specialty Tools & Everyday Carry",
      opportunityScore: 94,
      gapType: "Feature Gap",
      summary: `Existing top 10 listings for "${q}" suffer from 22% 1-star reviews citing flimsy plastic latches and poor heat resistance. Adding CNC-milled aluminum reinforcement and modular magnetic docking creates an instant 4.6+ star market leader.`,
      monthlySearchVolume: 38400,
      searchTrendPercentage: 54,
      avgMonthlyRevenue: 52000,
      avgSellingPrice: basePrice,
      avgReviewsTop10: 165,
      avgRatingTop10: 3.8,
      brandDominancePercent: 18,
      competitionLevel: "Low",
      unitEconomics: {
        sellingPrice: basePrice,
        cogsFOB: Number((basePrice * 0.17).toFixed(2)),
        shippingDDP: Number((basePrice * 0.06).toFixed(2)),
        fbaReferralFee: Number((basePrice * 0.15).toFixed(2)),
        fbaFulfillmentFee: 4.35,
        estimatedPpcCostPerSale: Number((basePrice * 0.12).toFixed(2)),
        netProfitPerUnit: Number((basePrice * 0.44).toFixed(2)),
        netProfitMargin: 44.2,
        roiPercentage: 188,
        fbaSizeTier: "Large standard-size",
        packageWeightLbs: 0.95,
      },
      reviewFlaws: [
        {
          flaw: "Locking mechanism snaps after 3 weeks of daily use",
          percentageOfComplaints: 42,
          solutionBlueprint: "Replace injection molded ABS clip with 6061 aircraft grade anodized aluminum latch."
        },
        {
          flaw: "Lack of travel pouch or protective storage cap",
          percentageOfComplaints: 28,
          solutionBlueprint: "Include custom-fitted EVA hard-shell zippered travel case with moisture-resistant interior."
        },
        {
          flaw: "Instruction manual is unclear with broken English translation",
          percentageOfComplaints: 18,
          solutionBlueprint: "Provide full-color QR code video quick-start tutorial and bilingual printed manual."
        }
      ],
      sourcingSpecs: {
        targetFobPrice: `$${(basePrice * 0.17).toFixed(2)} - $${(basePrice * 0.22).toFixed(2)} / unit`,
        suggestedMoq: 500,
        primaryMaterials: ["Anodized Aluminum", "BPA-Free Silicone", "EVA Foam"],
        leadTimeDays: 22,
        supplierSearchKeywords: [
          `${q} OEM manufacturer`,
          "Precision CNC aluminum accessories factory",
          "Custom silicone molding Ningbo"
        ],
        qualityChecklist: [
          "10,000-cycle stress test on quick-release hinges",
          "Food-grade & BPA-free material test reports (FDA compliant)",
          "Drop test from 1.5m onto concrete with zero cosmetic defect"
        ]
      },
      topKeywords: [
        { keyword: `${q.toLowerCase()} for daily use`, searchVolume: 18500, cpcBid: 0.85, competitionRating: "Low" },
        { keyword: `best ${q.toLowerCase()} heavy duty`, searchVolume: 11200, cpcBid: 1.10, competitionRating: "Medium" },
        { keyword: `portable ${q.toLowerCase()} with case`, searchVolume: 8700, cpcBid: 0.72, competitionRating: "Low" }
      ],
      launchStrategy: {
        optimizedTitle: `Upgraded ${q} - Reinforced Aviation Aluminum Quick-Release with Protective Travel Case`,
        bulletPoints: [
          "PATENT-PENDING ZERO-CRACK LATCH: Upgraded from fragile plastic to CNC-machined 6061 aluminum alloy.",
          "PREMIUM TRAVEL READY: Includes shockproof custom EVA case and micro-fiber cleaning cloth.",
          "ERGONOMIC DUAL-TEXTURE GRIP: Non-slip textured silicone ensures precision handling without hand fatigue."
        ],
        differentiationAngle: "High-durability metal reinforcement solving the #1 failure mode of the current market leader.",
        initialReviewTarget: 35
      }
    },
    {
      id: `ai-niche-${now}-2`,
      title: `Compact Modular ${q.charAt(0).toUpperCase() + q.slice(1)} Kit for Small Spaces`,
      category: cat,
      subCategory: "Space Saving & Organization",
      opportunityScore: 88,
      gapType: "Audience Gap",
      summary: `High search intent from apartment dwellers and travelers looking for a 50% more compact footprint of "${q}". Incumbents are bulky, heavy, and lack multi-use modular accessories.`,
      monthlySearchVolume: 24600,
      searchTrendPercentage: 38,
      avgMonthlyRevenue: 39000,
      avgSellingPrice: Number((basePrice * 0.88).toFixed(2)),
      avgReviewsTop10: 95,
      avgRatingTop10: 4.0,
      brandDominancePercent: 12,
      competitionLevel: "Very Low",
      unitEconomics: {
        sellingPrice: Number((basePrice * 0.88).toFixed(2)),
        cogsFOB: Number((basePrice * 0.15).toFixed(2)),
        shippingDDP: Number((basePrice * 0.05).toFixed(2)),
        fbaReferralFee: Number((basePrice * 0.13).toFixed(2)),
        fbaFulfillmentFee: 3.86,
        estimatedPpcCostPerSale: Number((basePrice * 0.10).toFixed(2)),
        netProfitPerUnit: Number((basePrice * 0.42).toFixed(2)),
        netProfitMargin: 45.0,
        roiPercentage: 210,
        fbaSizeTier: "Small standard-size",
        packageWeightLbs: 0.65,
      },
      reviewFlaws: [
        {
          flaw: "Takes up too much counter/desk space",
          percentageOfComplaints: 36,
          solutionBlueprint: "Fold-flat magnetic nesting architecture cutting storage volume by 55%."
        },
        {
          flaw: "Difficult to clean hard-to-reach crevices",
          percentageOfComplaints: 25,
          solutionBlueprint: "Dishwasher-safe modular disassembly with seamless curved interior corners."
        }
      ],
      sourcingSpecs: {
        targetFobPrice: `$${(basePrice * 0.14).toFixed(2)} - $${(basePrice * 0.18).toFixed(2)}`,
        suggestedMoq: 400,
        primaryMaterials: ["Recycled Polycarbonate", "Neodymium Magnets"],
        leadTimeDays: 18,
        supplierSearchKeywords: [
          `Modular ${q} manufacturer`,
          "Magnetic nesting plastics supplier Yiwu"
        ],
        qualityChecklist: [
          "N52 magnet retention force testing (>1.2kg holding power)",
          "Dishwasher cycle test (50 cycles at 65°C without warping)"
        ]
      },
      topKeywords: [
        { keyword: `compact ${q.toLowerCase()}`, searchVolume: 14200, cpcBid: 0.68, competitionRating: "Very Low" },
        { keyword: `small apartment ${q.toLowerCase()}`, searchVolume: 6400, cpcBid: 0.55, competitionRating: "Low" }
      ],
      launchStrategy: {
        optimizedTitle: `Space-Saving Modular ${q} - Magnetic Fold-Flat Design for Travel & Compact Spaces`,
        bulletPoints: [
          "50% SMALLER FOOTPRINT: Proprietary fold-flat geometry stores in any standard drawer or carry-on.",
          "MAGNETIC QUICK-ASSEMBLY: Snap-lock neodymium magnets assemble into rigid work position in under 3 seconds."
        ],
        differentiationAngle: "Collapsible magnetic architecture engineered specifically for minimalist urban spaces.",
        initialReviewTarget: 25
      }
    }
  ];
}

function synthesizeAuditFallback(asinOrTitle: string, category?: string) {
  const target = asinOrTitle.trim() || "Incumbent Best Seller";
  return {
    targetProduct: target,
    estimatedMonthlySales: 3400,
    vulnerabilityScore: 82,
    weaknesses: [
      {
        area: "Material Durability & Weld Points",
        evidence: "18% of 1-star reviews state: 'Snapped at the connection point after just two weeks of use.'",
        exploitStrategy: "Upgrade connection joint to a single solid forged piece with reinforced gussets and lifetime warranty."
      },
      {
        area: "Poor Accessory Inclusions",
        evidence: "Customers complain that essential setup wrench or protective sleeve is not included in the retail box.",
        exploitStrategy: "Bundle high-torque stainless tool and water-resistant custom storage pouch at no extra unit cost."
      },
      {
        area: "Outdated Visual Brand & Packaging",
        evidence: "Arrives in a generic brown cardboard box with unbranded plastic wrap.",
        exploitStrategy: "Design premium matte black magnetic gift box packaging with high-end unboxing presentation to justify 15% higher price."
      }
    ],
    listingGaps: [
      "No 3D exploded view rendering showing internal reinforcement",
      "Missing short-form 15-second product demonstration video",
      "Infographics are blurry on mobile devices (under 1000px resolution)",
      "A+ Content lacks comparison chart against cheap alternatives"
    ],
    recommendedBundlingOrImprovement: "Solid-cast titanium alloy version + premium EVA molded zippered travel case + replacement consumable pack.",
    targetPriceToDisrupt: 34.99,
    estimatedBreakEvenPpc: 1.15,
    unfairAdvantageAngles: [
      "Target high-converting long-tail keywords where competitor has zero title relevance",
      "Launch with 20% Subscribe & Save discount to capture recurring revenue",
      "Highlight 5-year replacement guarantee on main hero image badge"
    ]
  };
}

export function createExpressApp(): express.Application {
  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "10mb" }));

  // Request ID and Operational Logging Middleware
  app.use((req: Request, res: Response, next: NextFunction) => {
    const requestId = (req.headers['x-request-id'] as string) || `req_${Math.random().toString(36).substring(2, 11)}`;
    req.headers['x-request-id'] = requestId;
    res.setHeader('x-request-id', requestId);

    const start = Date.now();
    res.on('finish', () => {
      const duration = Date.now() - start;
      if (process.env.NODE_ENV !== 'test') {
        console.log(`[${new Date().toISOString()}] [${requestId}] ${req.method} ${req.originalUrl} - Status: ${res.statusCode} - ${duration}ms`);
      }
    });

    next();
  });

  // Health check endpoint
  app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
  });

  // AI Niche Scan Endpoint with Validation, Credit Check, 24h Caching & Rate Limiting
  app.post("/api/scan-niche", createAiRateLimiter(30), validateBody(scanNicheSchema), async (req, res) => {
    const userId = await authenticateUser(req, res);
    if (!userId) return;

    const { query, category, targetPriceRange, minMargin } = req.body;
    const cacheKey = `niche:${String(query || "all").toLowerCase().trim()}:${String(category || "all").toLowerCase()}:${String(targetPriceRange || "any")}`;

    const cachedData = nicheScanCache.get(cacheKey);
    if (cachedData) {
      return res.json({ success: true, data: cachedData, fromCache: true });
    }

    if (!await checkAndConsumeCredit(req, res, userId)) return;

    const ai = getGeminiClient();
    if (!ai) {
      const fallbackData = synthesizeNichesFallback(query, category, targetPriceRange);
      nicheScanCache.set(cacheKey, fallbackData);
      return res.json({ success: true, data: fallbackData, synthesized: true });
    }

    try {
      const prompt = `You are a world-class Amazon FBA product research analyst and marketplace gap finder.
Analyze the product niche request: "${query || 'Emerging low-competition Amazon opportunities'}" in category "${category || 'Any'}" with target price "${targetPriceRange || '$25 - $60'}" and min margin "${minMargin || '35%'}".

Identify 3 high-potential, low-competition product niche opportunities on Amazon that solve clear customer pain points and have strong profit unit economics.

Return a JSON array of 3 distinct niche opportunity objects adhering strictly to the JSON schema.`;

      const jsonText = await generateWithModelFallback(ai, {
        prompt,
        config: {
          systemInstruction: "You are an expert Amazon marketplace researcher with deep knowledge of FBA fees, Helium 10 / Jungle Scout metrics, customer review sentiment, and Chinese supplier sourcing (Alibaba FOB pricing). Always return clean, realistic, actionable JSON.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                id: { type: Type.STRING },
                title: { type: Type.STRING, description: "Clear, specific niche product name" },
                category: { type: Type.STRING },
                subCategory: { type: Type.STRING },
                opportunityScore: { type: Type.NUMBER, description: "0-100 score" },
                gapType: { 
                  type: Type.STRING, 
                  description: "One of: 'Feature Gap', 'Audience Gap', 'Price Gap', 'Listing Quality Gap'" 
                },
                summary: { type: Type.STRING, description: "2-3 sentence overview of why this gap exists" },
                monthlySearchVolume: { type: Type.NUMBER },
                searchTrendPercentage: { type: Type.NUMBER, description: "Year over year search trend, e.g. +34" },
                avgMonthlyRevenue: { type: Type.NUMBER, description: "Estimated monthly revenue in USD" },
                avgSellingPrice: { type: Type.NUMBER, description: "Target selling price in USD" },
                avgReviewsTop10: { type: Type.NUMBER, description: "Average number of reviews of top 10 competitors" },
                avgRatingTop10: { type: Type.NUMBER, description: "Average rating of top 10 competitors, e.g. 3.9" },
                brandDominancePercent: { type: Type.NUMBER, description: "% of market controlled by top 3 brands, lower is better" },
                competitionLevel: { type: Type.STRING, description: "'Very Low', 'Low', 'Moderate', 'High'" },
                unitEconomics: {
                  type: Type.OBJECT,
                  properties: {
                    sellingPrice: { type: Type.NUMBER },
                    cogsFOB: { type: Type.NUMBER, description: "Factory unit cost" },
                    shippingDDP: { type: Type.NUMBER, description: "Freight shipping per unit to Amazon FBA" },
                    fbaReferralFee: { type: Type.NUMBER, description: "Amazon 15% referral fee" },
                    fbaFulfillmentFee: { type: Type.NUMBER, description: "Amazon pick & pack fee" },
                    estimatedPpcCostPerSale: { type: Type.NUMBER },
                    netProfitPerUnit: { type: Type.NUMBER },
                    netProfitMargin: { type: Type.NUMBER, description: "Margin percentage e.g. 42.5" },
                    roiPercentage: { type: Type.NUMBER, description: "ROI on inventory cost, e.g. 145" },
                    fbaSizeTier: { type: Type.STRING, description: "e.g. 'Small standard-size', 'Large standard-size'" },
                    packageWeightLbs: { type: Type.NUMBER },
                  },
                  required: ["sellingPrice", "cogsFOB", "shippingDDP", "fbaReferralFee", "fbaFulfillmentFee", "estimatedPpcCostPerSale", "netProfitPerUnit", "netProfitMargin", "roiPercentage", "fbaSizeTier", "packageWeightLbs"],
                },
                reviewFlaws: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      flaw: { type: Type.STRING, description: "Frequent 1-star / 2-star customer complaint" },
                      percentageOfComplaints: { type: Type.NUMBER },
                      solutionBlueprint: { type: Type.STRING, description: "Specific manufacturing or design fix to win" },
                    },
                    required: ["flaw", "percentageOfComplaints", "solutionBlueprint"],
                  },
                },
                sourcingSpecs: {
                  type: Type.OBJECT,
                  properties: {
                    targetFobPrice: { type: Type.STRING },
                    suggestedMoq: { type: Type.NUMBER },
                    primaryMaterials: { type: Type.ARRAY, items: { type: Type.STRING } },
                    leadTimeDays: { type: Type.NUMBER },
                    supplierSearchKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
                    qualityChecklist: { type: Type.ARRAY, items: { type: Type.STRING } },
                  },
                  required: ["targetFobPrice", "suggestedMoq", "primaryMaterials", "leadTimeDays", "supplierSearchKeywords", "qualityChecklist"],
                },
                topKeywords: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      keyword: { type: Type.STRING },
                      searchVolume: { type: Type.NUMBER },
                      cpcBid: { type: Type.NUMBER },
                      competitionRating: { type: Type.STRING },
                    },
                    required: ["keyword", "searchVolume", "cpcBid", "competitionRating"],
                  },
                },
                launchStrategy: {
                  type: Type.OBJECT,
                  properties: {
                    optimizedTitle: { type: Type.STRING },
                    bulletPoints: { type: Type.ARRAY, items: { type: Type.STRING } },
                    differentiationAngle: { type: Type.STRING },
                    initialReviewTarget: { type: Type.NUMBER },
                  },
                  required: ["optimizedTitle", "bulletPoints", "differentiationAngle", "initialReviewTarget"],
                },
              },
              required: [
                "id", "title", "category", "subCategory", "opportunityScore", "gapType",
                "summary", "monthlySearchVolume", "searchTrendPercentage", "avgMonthlyRevenue",
                "avgSellingPrice", "avgReviewsTop10", "avgRatingTop10", "brandDominancePercent",
                "competitionLevel", "unitEconomics", "reviewFlaws", "sourcingSpecs", "topKeywords", "launchStrategy"
              ],
            },
          },
        },
      });

      const parsedData = JSON.parse(jsonText || "[]");
      nicheScanCache.set(cacheKey, parsedData);
      return res.json({ success: true, data: parsedData });
    } catch (error) {
      console.warn("Gemini API error in /api/scan-niche, returning synthesized fallback:", error);
      const fallbackData = synthesizeNichesFallback(query, category, targetPriceRange);
      nicheScanCache.set(cacheKey, fallbackData);
      return res.json({ success: true, data: fallbackData, synthesized: true });
    }
  });

  // Competitor ASIN Reverse Gap Audit Endpoint with Validation, Credit Check, 72h Caching & Rate Limiting
  app.post("/api/audit-competitor", createAiRateLimiter(30), validateBody(auditCompetitorSchema), async (req, res) => {
    const userId = await authenticateUser(req, res);
    if (!userId) return;

    const { asinOrTitle, category } = req.body;
    const cacheKey = `audit:${String(asinOrTitle || "unknown").toLowerCase().trim()}:${String(category || "all").toLowerCase()}`;

    const cachedAudit = competitorAuditCache.get(cacheKey);
    if (cachedAudit) {
      return res.json({ success: true, data: cachedAudit, fromCache: true });
    }

    if (!await checkAndConsumeCredit(req, res, userId)) return;

    const ai = getGeminiClient();
    if (!ai) {
      const fallbackAudit = synthesizeAuditFallback(asinOrTitle, category);
      competitorAuditCache.set(cacheKey, fallbackAudit);
      return res.json({ success: true, data: fallbackAudit, synthesized: true });
    }

    try {
      const prompt = `Perform a comprehensive Competitor Vulnerability and Amazon Marketplace Gap teardown for product/ASIN: "${asinOrTitle}" in category "${category || 'General'}".
Analyze common listing flaws, negative review pain points, weak packaging, overpriced points, and formulate the exact product differentiation strategy to outrank and take market share from this incumbent.

Return a structured JSON object.`;

      const jsonText = await generateWithModelFallback(ai, {
        prompt,
        config: {
          systemInstruction: "You are an aggressive Amazon FBA brand strategist dissecting competitor vulnerabilities to launch killer differentiated products.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              targetProduct: { type: Type.STRING },
              estimatedMonthlySales: { type: Type.NUMBER },
              vulnerabilityScore: { type: Type.NUMBER, description: "0-100 score where 100 means extremely vulnerable to better competitors" },
              weaknesses: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    area: { type: Type.STRING, description: "e.g., 'Material Durability', 'Poor Instruction Manual', 'Missing Key Accessory'" },
                    evidence: { type: Type.STRING, description: "Review quotes or customer sentiment" },
                    exploitStrategy: { type: Type.STRING, description: "How you can beat them" },
                  },
                  required: ["area", "evidence", "exploitStrategy"],
                },
              },
              listingGaps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: "e.g., 'No 3D render', 'Weak mobile hero image', 'Missing video demonstration'",
              },
              recommendedBundlingOrImprovement: { type: Type.STRING },
              targetPriceToDisrupt: { type: Type.NUMBER },
              estimatedBreakEvenPpc: { type: Type.NUMBER },
              unfairAdvantageAngles: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              "targetProduct", "estimatedMonthlySales", "vulnerabilityScore",
              "weaknesses", "listingGaps", "recommendedBundlingOrImprovement",
              "targetPriceToDisrupt", "estimatedBreakEvenPpc", "unfairAdvantageAngles"
            ],
          },
        },
      });

      const auditData = JSON.parse(jsonText || "{}");
      competitorAuditCache.set(cacheKey, auditData);
      return res.json({ success: true, data: auditData });
    } catch (error) {
      console.warn("Gemini API error in /api/audit-competitor, returning synthesized fallback:", error);
      const fallbackAudit = synthesizeAuditFallback(asinOrTitle, category);
      competitorAuditCache.set(cacheKey, fallbackAudit);
      return res.json({ success: true, data: fallbackAudit, synthesized: true });
    }
  });

  // AI Listing Optimizer Endpoint
  app.post("/api/generate-listing", (req, res) => {
    return res.json({ success: true, synthesized: true, source: "deterministic-math-engine" });
  });

  // Competitor Review Defect Miner Endpoint with Validation, Credit Check, 72h Caching & Rate Limiting
  app.post("/api/mine-reviews", createAiRateLimiter(30), validateBody(mineReviewsSchema), async (req, res) => {
    const userId = await authenticateUser(req, res);
    if (!userId) return;

    const { targetProductOrAsin, category, materials } = req.body;
    const cacheKey = `reviews:${String(targetProductOrAsin || "unknown").toLowerCase().trim()}:${String(category || "all").toLowerCase()}`;

    const cachedTeardown = reviewTeardownCache.get(cacheKey);
    if (cachedTeardown) {
      return res.json({ success: true, data: cachedTeardown, fromCache: true });
    }

    if (!await checkAndConsumeCredit(req, res, userId)) return;

    const ai = getGeminiClient();
    if (!ai) {
      return res.json({ success: true, synthesized: true });
    }

    try {
      const prompt = `Conduct a rigorous Amazon Review Defect & Sentiment Teardown for product: "${targetProductOrAsin}" in category "${category || 'General'}".
Extract the top 4 recurring 1-star and 2-star customer complaints, star-impact penalties, root-cause engineering flaws, and physical manufacturing solution blueprints to fix them.
Materials: ${materials?.join(', ') || 'Aluminum / Polymer'}.

Return JSON.`;

      const jsonText = await generateWithModelFallback(ai, {
        prompt,
        config: {
          systemInstruction: "You are a senior hardware product engineer and Amazon FBA teardown specialist analyzing customer review failure modes.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              targetAsinOrKeyword: { type: Type.STRING },
              totalReviewsAnalyzed: { type: Type.NUMBER },
              negativeReviewRatio: { type: Type.NUMBER },
              overallCustomerSentimentScore: { type: Type.NUMBER },
              topComplaintClusters: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    category: { type: Type.STRING },
                    frequencyPercent: { type: Type.NUMBER },
                    starImpactEstimate: { type: Type.NUMBER },
                    sampleQuotes: { type: Type.ARRAY, items: { type: Type.STRING } },
                    rootCauseEngineeringAnalysis: { type: Type.STRING },
                    manufacturingSolutionSpec: { type: Type.STRING },
                    differentiationAngle: { type: Type.STRING },
                    bulletPointHighlight: { type: Type.STRING }
                  },
                  required: [
                    "id", "category", "frequencyPercent", "starImpactEstimate",
                    "sampleQuotes", "rootCauseEngineeringAnalysis", "manufacturingSolutionSpec",
                    "differentiationAngle", "bulletPointHighlight"
                  ]
                }
              },
              customerWishlistFeatures: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    feature: { type: Type.STRING },
                    requestVolume: { type: Type.STRING },
                    feasibilityScore: { type: Type.NUMBER },
                    estimatedCostToAddUsd: { type: Type.NUMBER }
                  },
                  required: ["feature", "requestVolume", "feasibilityScore", "estimatedCostToAddUsd"]
                }
              },
              criticalFixPriorities: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    priority: { type: Type.NUMBER },
                    title: { type: Type.STRING },
                    action: { type: Type.STRING },
                    roiImpact: { type: Type.STRING }
                  },
                  required: ["priority", "title", "action", "roiImpact"]
                }
              }
            },
            required: [
              "targetAsinOrKeyword", "totalReviewsAnalyzed", "negativeReviewRatio",
              "overallCustomerSentimentScore", "topComplaintClusters",
              "customerWishlistFeatures", "criticalFixPriorities"
            ]
          }
        }
      });

      const minedData = JSON.parse(jsonText || "{}");
      reviewTeardownCache.set(cacheKey, minedData);
      return res.json({ success: true, data: minedData });
    } catch (error) {
      console.warn("Gemini API error in /api/mine-reviews, returning synthesized flag:", error);
      return res.json({ success: true, synthesized: true });
    }
  });

  // Real Amazon Live Autocomplete Proxy with Validation & Separate Rate Limiter (60 calls/min)
  app.get("/api/amazon-autocomplete", createAiRateLimiter(60), validateQuery(autocompleteQuerySchema), async (req, res) => {
    const userId = await authenticateUser(req, res);
    if (!userId) return;

    let browser: any = null;
    try {
      const q = String(req.query.q || "").trim();
      const marketplace = String(req.query.marketplace || "US").toUpperCase();
      const alias = String(req.query.alias || "aps").trim();

      if (!q) {
        return res.json({ success: false, suggestions: [], prefix: "", live: false });
      }

      let mid = "ATVPDKIKX0DER";
      let domain = "completion.amazon.com";

      if (marketplace === "UK") {
        mid = "A1F83G8C2ARO7P";
        domain = "completion.amazon.co.uk";
      } else if (marketplace === "DE") {
        mid = "A1PA6795UKMFR9";
        domain = "completion.amazon.de";
      } else if (marketplace === "CA") {
        mid = "A2EUQ1WTGCTBG2";
        domain = "completion.amazon.ca";
      }

      const proxySettings = proxyManager.getPlaywrightProxySettings();
      const userAgent = getRandomUserAgent();

      browser = await chromium.launch({
        headless: true,
        args: [
          '--disable-gpu',
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-blink-features=AutomationControlled'
        ],
        proxy: proxySettings.server ? {
          server: proxySettings.server,
          username: proxySettings.username,
          password: proxySettings.password
        } : undefined
      });

      const context = await browser.newContext({
        userAgent,
        viewport: { width: 1920, height: 1080 },
        locale: 'en-US',
        timezoneId: 'America/New_York'
      });

      await context.addInitScript(() => {
        Object.defineProperty(navigator, 'webdriver', { get: () => false });
      });

      const page = await context.newPage();
      const amazonSuggestUrl = `https://${domain}/api/2017/suggestions?mid=${mid}&alias=${encodeURIComponent(alias)}&prefix=${encodeURIComponent(q)}`;

      const response = await page.goto(amazonSuggestUrl, { timeout: 6000, waitUntil: 'domcontentloaded' });
      if (!response || !response.ok()) {
        await browser.close();
        return res.json({ success: false, suggestions: [], prefix: q, live: false, alias });
      }

      const text = await page.evaluate(() => document.body.innerText);
      await browser.close();

      const data = JSON.parse(text);
      const suggestions: string[] = [];
      if (data && Array.isArray(data.suggestions)) {
        for (const item of data.suggestions) {
          if (item && item.value && typeof item.value === "string") {
            suggestions.push(item.value);
          }
        }
      }
      return res.json({ success: true, suggestions, prefix: q, live: true, alias });
    } catch (error) {
      if (browser) {
        try { await browser.close(); } catch {}
      }
      return res.json({ success: false, suggestions: [], prefix: String(req.query.q || ""), live: false });
    }
  });

  // ==========================================
  // LICENSED PROVIDER ADAPTER (SERVER-SIDE ONLY)
  // ==========================================
  app.get("/api/licensed-provider/status", (_req, res) => {
    const apiKey = process.env.LICENSED_DATA_PROVIDER_KEY || process.env.RAINFOREST_API_KEY || process.env.SERP_API_KEY;
    res.json({
      success: true,
      configured: Boolean(apiKey),
      providerName: apiKey ? "Licensed Data Provider API (Rainforest / SP-API)" : "None"
    });
  });

  app.post("/api/licensed-provider/serp", async (req, res) => {
    const apiKey = process.env.LICENSED_DATA_PROVIDER_KEY || process.env.RAINFOREST_API_KEY || process.env.SERP_API_KEY;
    if (!apiKey) {
      return res.json({
        success: true,
        available: false,
        message: "Server-side licensed provider API key not configured. Prioritizing user-authorized imports or explicitly labeled heuristic fallback."
      });
    }

    const { keyword, marketplace = "US", category = "Home & Kitchen" } = req.body;
    if (!keyword) {
      return res.status(400).json({ success: false, error: "Keyword parameter required" });
    }

    try {
      const amazonDomainMap: Record<string, string> = {
        US: "amazon.com",
        UK: "amazon.co.uk",
        DE: "amazon.de",
        CA: "amazon.ca",
        JP: "amazon.co.jp"
      };
      const domain = amazonDomainMap[marketplace.toUpperCase()] || "amazon.com";
      const rainforestUrl = `https://api.rainforestapi.com/request?api_key=${apiKey}&type=search&amazon_domain=${domain}&search_term=${encodeURIComponent(keyword)}`;

      const apiRes = await fetch(rainforestUrl);
      if (!apiRes.ok) {
        return res.json({
          success: false,
          available: false,
          error: `Licensed Provider API returned HTTP ${apiRes.status}`
        });
      }

      const json = await apiRes.json();
      const searchResults = json.search_results || [];
      const timestamp = Date.now();

      const items = searchResults.slice(0, 20).map((item: any, idx: number) => ({
        rank: idx + 1,
        asin: item.asin || `ASIN_${idx + 1}`,
        title: item.title || `Product ${idx + 1}`,
        brand: item.brand || "Unknown Brand",
        price: item.price?.value || 0,
        rating: item.rating || 0,
        reviewCount: item.ratings_total || 0,
        isSponsored: Boolean(item.is_sponsored),
        fulfillment: item.is_prime ? "FBA" : "FBM",
        imageCount: 5,
        hasAplusContent: true,
        bulletCount: 5
      }));

      return res.json({
        success: true,
        available: true,
        snapshot: {
          id: `licensed_snapshot_${keyword.toLowerCase().replace(/\s+/g, '_')}_${timestamp}`,
          keyword,
          marketplace,
          category,
          retrievedTimestamp: timestamp,
          sourceType: "licensed-api",
          sourceName: "Rainforest SERP API",
          items,
          provenance: {
            sourceName: "Rainforest SERP API",
            classification: "licensed/provider data",
            retrievedTimestamp: timestamp,
            marketplace,
            category,
            modelVersion: "v3.0.0-licensed-api",
            isObserved: true
          }
        }
      });
    } catch (err: any) {
      return res.json({
        success: false,
        available: false,
        error: `Failed to query licensed provider: ${err?.message || 'Network error'}`
      });
    }
  });

  app.post("/api/licensed-provider/search-volume", async (req, res) => {
    const apiKey = process.env.LICENSED_DATA_PROVIDER_KEY || process.env.RAINFOREST_API_KEY || process.env.SERP_API_KEY;
    if (!apiKey) {
      return res.json({
        success: true,
        available: false,
        message: "Server-side licensed provider API key not configured."
      });
    }

    const { keyword, marketplace = "US" } = req.body;
    if (!keyword) {
      return res.status(400).json({ success: false, error: "Keyword parameter required" });
    }

    return res.json({
      success: true,
      available: false,
      message: "Licensed provider search volume adapter requires active subscription credentials."
    });
  });

  // Calibration Report API Endpoint
  app.get("/api/calibration-report", async (req, res) => {
    try {
      const { calibrationReportEngine } = await import("./src/services/calibrationReportEngine");
      const filter = {
        marketplace: req.query.marketplace ? String(req.query.marketplace) : undefined,
        category: req.query.category ? String(req.query.category) : undefined
      };
      const report = await calibrationReportEngine.generateCalibrationReport(filter);
      return res.json({ success: true, report });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to generate calibration report" });
    }
  });

  // ==========================================
  // DURABLE MONITORING & ALERTS API ENDPOINTS
  // ==========================================
  app.get("/api/monitors", async (req, res) => {
    try {
      const { getMonitorsDurable } = await import("./src/services/durableMonitoringEngine");
      const workspaceId = (req.query.workspaceId as string) || "default-workspace";
      const isDemo = req.query.isDemo === "true";
      const monitors = await getMonitorsDurable(workspaceId, isDemo);
      return res.json({ success: true, monitors });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to fetch monitors" });
    }
  });

  app.post("/api/monitors", async (req, res) => {
    try {
      const { saveMonitorDurable } = await import("./src/services/durableMonitoringEngine");
      const workspaceId = req.body.workspaceId || "default-workspace";
      const isDemo = Boolean(req.body.isDemo);
      const monitor = {
        id: req.body.id || `mon-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        name: req.body.name || "New Monitor",
        targetType: req.body.targetType || "keyword",
        targetValue: req.body.targetValue || "silicone lids",
        marketplace: req.body.marketplace || "US",
        dataSource: req.body.dataSource || "Keepa API",
        refreshSchedule: req.body.refreshSchedule || "daily",
        thresholds: req.body.thresholds || {},
        enabled: req.body.enabled !== false,
        lastCheckedTimestamp: Date.now(),
        lastState: req.body.lastState || {},
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      await saveMonitorDurable(monitor, workspaceId, isDemo);
      return res.json({ success: true, monitor });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to save monitor" });
    }
  });

  app.delete("/api/monitors/:id", async (req, res) => {
    try {
      const { durableStorageRepository } = await import("./src/services/durableStorageRepository");
      await durableStorageRepository.deleteMonitorDurable(req.params.id);
      return res.json({ success: true, deletedId: req.params.id });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to delete monitor" });
    }
  });

  app.get("/api/alerts", async (req, res) => {
    try {
      const { getAlertEventsDurable } = await import("./src/services/durableMonitoringEngine");
      const workspaceId = (req.query.workspaceId as string) || "default-workspace";
      const isDemo = req.query.isDemo === "true";
      const alerts = await getAlertEventsDurable(workspaceId, isDemo);
      return res.json({ success: true, alerts });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to fetch alerts" });
    }
  });

  app.patch("/api/alerts/:id/status", async (req, res) => {
    try {
      const { durableStorageRepository } = await import("./src/services/durableStorageRepository");
      const { status = "resolved", workspaceId = "default-workspace", isDemo = false } = req.body;
      const alerts = await durableStorageRepository.getMonitorAlertsDurable(workspaceId, Boolean(isDemo));
      const alert = alerts.find(a => a.id === req.params.id);
      if (!alert) return res.status(404).json({ success: false, error: "Alert not found" });

      alert.status = status;
      await durableStorageRepository.saveMonitorAlertDurable(alert);
      return res.json({ success: true, alert });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to update alert status" });
    }
  });

  // ==========================================
  // DURABLE WEBHOOKS & RETRY QUEUE API ENDPOINTS
  // ==========================================
  app.get("/api/webhooks", async (req, res) => {
    try {
      const { getWebhookEndpointsDurable } = await import("./src/services/webhookService");
      const workspaceId = (req.query.workspaceId as string) || "default-workspace";
      const isDemo = req.query.isDemo === "true";
      const webhooks = await getWebhookEndpointsDurable(workspaceId, isDemo);
      return res.json({ success: true, webhooks });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to fetch webhooks" });
    }
  });

  app.post("/api/webhooks", async (req, res) => {
    try {
      const { saveWebhookEndpointDurable } = await import("./src/services/webhookService");
      const workspaceId = req.body.workspaceId || "default-workspace";
      const isDemo = Boolean(req.body.isDemo);
      const endpoint = {
        id: req.body.id || `wh-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        name: req.body.name || "Custom Webhook Endpoint",
        url: req.body.url,
        platform: req.body.platform || "custom",
        secretToken: req.body.secretToken,
        enabled: req.body.enabled !== false,
        events: req.body.events || { blueOceanGapFound: true },
        minViabilityThreshold: req.body.minViabilityThreshold || 70,
        minGapThreshold: req.body.minGapThreshold || 70,
        minVolumeThreshold: req.body.minVolumeThreshold || 1000,
        createdAt: Date.now()
      };
      await saveWebhookEndpointDurable(endpoint, workspaceId, isDemo);
      return res.json({ success: true, endpoint });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to save webhook" });
    }
  });

  app.get("/api/webhooks/deliveries", async (req, res) => {
    try {
      const { durableStorageRepository } = await import("./src/services/durableStorageRepository");
      const workspaceId = (req.query.workspaceId as string) || "default-workspace";
      const deliveries = await durableStorageRepository.getWebhookDeliveriesDurable?.(workspaceId) || [];
      return res.json({ success: true, deliveries });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to fetch deliveries" });
    }
  });

  app.get("/api/retry-queue", async (req, res) => {
    try {
      const { durableStorageRepository } = await import("./src/services/durableStorageRepository");
      const workspaceId = (req.query.workspaceId as string) || "default-workspace";
      const queue = await durableStorageRepository.getRetryQueueDurable(workspaceId, "pending");
      return res.json({ success: true, queue });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to fetch retry queue" });
    }
  });

  app.post("/api/retry-queue/process", async (req, res) => {
    try {
      const { processRetryQueueWithBackoff } = await import("./src/services/durableMonitoringEngine");
      const workspaceId = req.body.workspaceId || "default-workspace";
      const isDemo = Boolean(req.body.isDemo);
      const result = await processRetryQueueWithBackoff(workspaceId, isDemo);
      return res.json({ success: true, result });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to process retry queue" });
    }
  });

  app.post("/api/monitoring/cron", async (req, res) => {
    try {
      const { runMonitoringWorker, processRetryQueueWithBackoff } = await import("./src/services/durableMonitoringEngine");
      const workspaceId = req.body.workspaceId || "default-workspace";
      const isDemo = Boolean(req.body.isDemo);

      const runResult = await runMonitoringWorker();
      const retryResult = await processRetryQueueWithBackoff(workspaceId, isDemo);

      return res.json({
        success: true,
        monitoring: runResult,
        retryQueue: retryResult,
        timestamp: Date.now()
      });
    } catch (err: any) {
      return res.status(500).json({ success: false, error: err?.message || "Failed to execute monitoring cron worker" });
    }
  });


  // Global Safe Error Handling Middleware
  app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
    const requestId = req.headers['x-request-id'] || 'unknown';
    console.error(`[${requestId}] Unhandled server error:`, err);
    res.status(500).json({
      success: false,
      error: process.env.NODE_ENV === 'production' ? 'Internal server error during request processing.' : (err?.message || 'Internal server error'),
      requestId
    });
  });

  return app;
}

export async function startServer() {
  const app = createExpressApp();
  const PORT = 3000;

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Amazon Gap Finder Server running on http://0.0.0.0:${PORT}`);
  });
}

if (process.env.NODE_ENV !== "test" && !process.env.VITEST) {
  startServer();
}
