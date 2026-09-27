import express, { Request, Response, NextFunction } from "express";
import path from "path";
import fs from "fs";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";
import { GoogleGenAI, Type } from "@google/genai";
import { chromium } from "playwright-extra";
import stealth from "puppeteer-extra-plugin-stealth";
import formidable from "formidable";
import { proxyManager } from "./src/services/proxyManager";
import { DEFAULT_AMAZON_TAXONOMY, parseAmazonDirectoryHtml } from "./src/services/amazonTaxonomyCrawler";
import { generateCategoryAwareAudit, generateReviewTeardownAnalysis } from "./src/services/reviewDefectMiningEngine";
import { generateDynamicNicheDossier } from "./src/services/nicheOpportunityEngine";
import { parseAmazonSerpHtml, DEFAULT_BROWSER_HEADERS, getMarketplaceLocalization, getLocalizedBrowserHeaders, ALLOWED_AMAZON_DOMAINS, ScrapedListing } from "./src/services/clientLiveScraper";
import { serpSnapshotCacheManager, generateSnapshotCacheKey, AmazonLiveBlockedException } from "./src/services/serpSnapshotEngine";
import { executeBulkIngestionPipelineAsync, BulkFilePayload } from "./src/services/csvBulkIngestionEngine";
import { sanitizeFileName } from "./src/services/security/csvSanitizer";
import {
  fetchLiveAutocompleteStream,
  getRotatingBrowserHeaders,
  executeWithAdaptiveBackoff,
  getRandomFingerprint
} from "./src/services/amazonScraperService";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

dotenv.config();

chromium.use(stealth());

function getRandomUserAgent(): string {
  return getRandomFingerprint().userAgent;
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
interface RateLimitTracker {
  count: number;
  windowStart: number;
}

export const userRequestTrackers = new Map<string, RateLimitTracker>();

export function createAiRateLimiter(maxCallsPerHour = 30) {
  const WINDOW_MS = 60 * 60 * 1000; // 1 hour

  return (req: Request, res: Response, next: NextFunction) => {
    const clientId = String(
      req.ip ||
      req.socket.remoteAddress ||
      "unknown-client"
    );

    const now = Date.now();
    let tracker = userRequestTrackers.get(clientId);

    if (!tracker || (now - tracker.windowStart) > WINDOW_MS) {
      tracker = { count: 1, windowStart: now };
      userRequestTrackers.set(clientId, tracker);
      return next();
    }

    if (tracker.count >= maxCallsPerHour) {
      const resetInMinutes = Math.ceil((tracker.windowStart + WINDOW_MS - now) / 60000);
      return res.status(429).json({
        success: false,
        error: `AI Quota Exceeded: Hourly limit of ${maxCallsPerHour} AI operations reached. Try again in ${resetInMinutes} minutes or use offline mathematical tools.`,
        retryAfterMinutes: resetInMinutes,
        rateLimited: true
      });
    }

    tracker.count += 1;
    next();
  };
}

// Zod Validation Schemas
const scanNicheSchema = z.object({
  query: z.string().max(200).optional(),
  category: z.string().max(100).optional(),
  targetPriceRange: z.string().max(50).optional(),
  minMargin: z.string().max(20).optional(),
  workspaceId: z.string().max(100).optional(),
});

const auditCompetitorSchema = z.object({
  asinOrTitle: z.string().min(1, "ASIN or Title is required").max(100),
  category: z.string().max(100).optional(),
  workspaceId: z.string().max(100).optional(),
});

const mineReviewsSchema = z.object({
  targetProductOrAsin: z.string().min(1, "Target product or ASIN is required").max(100),
  category: z.string().max(100).optional(),
  materials: z.array(z.string().max(50)).max(10).optional(),
  workspaceId: z.string().max(100).optional(),
});

const autocompleteQuerySchema = z.object({
  q: z.string().max(200).optional(),
  keyword: z.string().max(200).optional(),
  marketplace: z.enum(["US", "UK", "DE", "CA", "JP"]).default("US"),
  alias: z.string().max(50).default("aps"),
  categoryAlias: z.string().max(50).optional(),
});

const taxonomyQuerySchema = z.object({
  tld: z.string().max(50).optional(),
  marketplace: z.enum(["US", "UK", "DE", "CA", "JP"]).optional(),
});

const liveSerpSchema = z.object({
  keyword: z.string().max(200).optional(),
  q: z.string().max(200).optional(),
  marketplace: z.enum(["US", "UK", "DE", "CA", "JP"]).default("US"),
  categoryAlias: z.string().max(50).optional(),
  alias: z.string().max(50).optional(),
});

const generateListingSchema = z.object({
  productTitle: z.string().max(200).optional(),
  coreKeyword: z.string().max(200).optional(),
  category: z.string().max(100).optional(),
  brandName: z.string().max(100).optional(),
  materials: z.array(z.string().max(100)).max(20).optional(),
  gapKeywords: z.array(z.string().max(200)).max(50).optional(),
  competitorWeaknesses: z.array(z.string().max(300)).max(20).optional(),
  workspaceId: z.string().max(100).optional(),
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

// Supabase client for credit consumption and tenant/workspace authorization
const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '';
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.VITE_SUPABASE_ANON_KEY || '';
export const serverSupabase = (supabaseUrl && supabaseServiceKey) ? createClient(supabaseUrl, supabaseServiceKey) : null;

export async function checkWorkspaceAuthorization(userId: string, workspaceId: string): Promise<boolean> {
  if (!workspaceId) return true;
  if (!serverSupabase) return true; // Graceful fallback when Supabase client is not configured

  try {
    const { data: membership, error } = await serverSupabase
      .from('workspace_memberships')
      .select('id, role')
      .eq('workspace_id', workspaceId)
      .eq('user_id', userId)
      .maybeSingle();

    if (error || !membership) {
      return false;
    }
    return true;
  } catch (err) {
    console.warn("Workspace authorization check error:", err);
    return false;
  }
}

async function checkAndConsumeCredit(req: Request, res: Response): Promise<boolean> {
  const requestedWorkspaceId = String(
    req.body?.workspaceId ||
    req.headers['x-workspace-id'] ||
    req.query?.workspaceId ||
    ''
  ).trim();

  // Security: Extract authenticated user ID strictly from verified Supabase Bearer token.
  // Do not trust arbitrary client headers (e.g. x-user-id) to prevent identity spoofing.
  const authHeader = req.headers.authorization;
  let userId: string | null = null;

  if (serverSupabase && authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    const { data: { user }, error } = await serverSupabase.auth.getUser(token);
    if (user && !error) {
      userId = user.id;
    }
  }

  if (requestedWorkspaceId) {
    if (!userId) {
      res.status(401).json({
        success: false,
        error: "Authentication required for workspace-scoped operations."
      });
      return false;
    }

    const isAuthorized = await checkWorkspaceAuthorization(userId, requestedWorkspaceId);
    if (!isAuthorized) {
      res.status(403).json({
        success: false,
        error: "Forbidden: You do not have authorization to access or perform operations on this workspace."
      });
      return false;
    }
  }

  if (!serverSupabase) {
    return true; // Local demo mode when no workspace restriction fails
  }

  if (!userId) {
    if (process.env.NODE_ENV === 'test') {
      return true; // Dev/test mode fallback when unauthenticated in test environment without workspaceId
    }
    res.status(401).json({
      success: false,
      error: "Authentication required for credit-metered operations."
    });
    return false;
  }

  // Resource / Tenant Authorization Check:
  // If workspaceId is provided in request body, query params, or x-workspace-id header,
  // ensure the authenticated user holds valid workspace membership.
  const workspaceId = (req.body?.workspaceId as string) || (req.query?.workspaceId as string) || (req.headers['x-workspace-id'] as string);

  if (workspaceId) {
    try {
      const { data: membership, error: memError } = await serverSupabase
        .from('workspace_memberships')
        .select('id')
        .eq('workspace_id', workspaceId)
        .eq('user_id', userId)
        .maybeSingle();

      if (memError || !membership) {
        res.status(403).json({
          success: false,
          error: "Authorization Error: You do not have permission to access resources in this workspace."
        });
        return false;
      }
    } catch (authzErr) {
      console.warn("Workspace authorization check warning:", authzErr);
      res.status(403).json({
        success: false,
        error: "Authorization Error: You do not have permission to access resources in this workspace."
      });
      return false;
    }
  }

  try {
    const { data: success, error } = await serverSupabase.rpc('consume_scan_credit', { p_user_id: userId });
    if (error || success === false) {
      res.status(429).json({
        success: false,
        error: "Scan Credit Quota Exceeded: Daily FBA research scan limit reached.",
        creditExhausted: true
      });
      return false;
    }
    return true;
  } catch (err) {
    console.warn("Credit check warning:", err);
    return true;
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
  const dossier = generateDynamicNicheDossier(query || "Specialty Product", category);
  if (targetPrice && targetPrice.includes("$")) {
    const customPrice = parseFloat(targetPrice.replace(/[^0-9.]/g, ""));
    if (customPrice && !isNaN(customPrice)) {
      dossier.avgSellingPrice = customPrice;
      dossier.unitEconomics.sellingPrice = customPrice;
    }
  }
  return [dossier];
}

function synthesizeAuditFallback(asinOrTitle: string, category?: string) {
  return generateCategoryAwareAudit(asinOrTitle, category);
}

export function createExpressApp(): express.Application {
  const app = express();
  app.set("trust proxy", 1);
  app.disable("x-powered-by");
  app.use(express.json({ limit: "10mb" }));

  // Security Headers Middleware
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "geolocation=(), microphone=(), camera=(), payment=()");
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    next();
  });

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
    res.json({
      status: "healthy",
      uptime: process.uptime(),
      version: "2.4.0",
      timestamp: Date.now()
    });
  });

  // Zero-Trust Bulk Multipart CSV Ingestion Route (Streaming from disk, 100+ Files support)
  app.post("/api/keywords/secure-bulk-upload", createAiRateLimiter(30), (req: Request, res: Response) => {
    const form = formidable({
      multiples: true,
      maxFileSize: 25 * 1024 * 1024, // Max individual file size: 25MB
      maxFiles: 150, // Max concurrent files per batch: 150 files
      filter: function ({ mimetype, originalFilename }) {
        const name = (originalFilename || '').toLowerCase();
        const validExt = name.endsWith('.csv') || name.endsWith('.txt') || name.endsWith('.tsv');
        const validMime = !mimetype || mimetype.includes('csv') || mimetype.includes('text') || mimetype.includes('excel');
        return validExt && validMime;
      }
    });

    form.parse(req, async (err, _fields, files) => {
      if (err) {
        return res.status(400).json({
          success: false,
          error: "BULK_UPLOAD_FAILED",
          message: err.message || "Failed to process multipart bulk upload."
        });
      }

      let fileArray: formidable.File[] = [];
      const uploadedFiles = files.files || files.file;

      if (Array.isArray(uploadedFiles)) {
        fileArray = uploadedFiles;
      } else if (uploadedFiles) {
        fileArray = [uploadedFiles];
      }

      if (fileArray.length === 0) {
        return res.status(400).json({
          success: false,
          error: "NO_FILES_PROVIDED",
          message: "No valid CSV/txt files were attached to the upload request."
        });
      }

      const filePayloads: BulkFilePayload[] = [];
      for (const f of fileArray) {
        const filepath = f.filepath || (f as any).path;
        if (filepath) {
          filePayloads.push({
            name: sanitizeFileName(f.originalFilename),
            filepath
          });
        }
      }

      try {
        const result = await executeBulkIngestionPipelineAsync(filePayloads);

        return res.json({
          success: true,
          ...result.telemetry,
          records: result.records
        });
      } catch (pipelineErr: any) {
        return res.status(500).json({
          success: false,
          error: "PIPELINE_ERROR",
          message: pipelineErr?.message || "Error processing bulk stream pipeline."
        });
      } finally {
        // Safe non-blocking async cleanup of temp disk files
        for (const f of fileArray) {
          const filepath = f.filepath || (f as any).path;
          if (filepath) {
            fs.unlink(filepath, () => {});
          }
        }
      }
    });
  });

  // AI Niche Scan Endpoint with Validation, Credit Check, 24h Caching & Rate Limiting
  app.post("/api/scan-niche", createAiRateLimiter(30), validateBody(scanNicheSchema), async (req, res) => {
    if (!await checkAndConsumeCredit(req, res)) return;

    const { query, category, targetPriceRange, minMargin } = req.body;
    const cacheKey = `niche:${String(query || "all").toLowerCase().trim()}:${String(category || "all").toLowerCase()}:${String(targetPriceRange || "any")}`;

    const cachedData = nicheScanCache.get(cacheKey);
    if (cachedData) {
      return res.json({ success: true, data: cachedData, fromCache: true });
    }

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

  // Competitor ASIN Reverse Gap Audit & Teardown Endpoint Handler
  const handleCompetitorAudit = async (req: Request, res: Response) => {
    if (!await checkAndConsumeCredit(req, res)) return;

    const asinOrTitle = String(req.body.asinOrTitle || req.body.asin || req.body.targetProductOrAsin || "").trim();
    const category = String(req.body.category || "").trim();

    if (!asinOrTitle) {
      return res.status(400).json({ success: false, error: "ASIN or Title is required" });
    }

    const cacheKey = `audit:${asinOrTitle.toLowerCase()}:${String(category || "all").toLowerCase()}`;

    const cachedAudit = competitorAuditCache.get(cacheKey);
    if (cachedAudit) {
      return res.json({ success: true, data: cachedAudit, fromCache: true });
    }

    const ai = getGeminiClient();
    if (!ai) {
      const fallbackAudit = generateCategoryAwareAudit(asinOrTitle, category);
      competitorAuditCache.set(cacheKey, fallbackAudit);
      return res.json({ success: true, data: fallbackAudit, synthesized: true });
    }

    try {
      const prompt = `Perform a comprehensive Competitor Vulnerability and Amazon Marketplace Gap teardown for product/ASIN: "${asinOrTitle}" in category "${category || 'General'}".
Analyze common listing flaws, negative review pain points, weak packaging, overpriced points, and formulate the exact product differentiation strategy to outrank and take market share from this incumbent.

Return a structured JSON object adhering strictly to the schema.`;

      const jsonText = await generateWithModelFallback(ai, {
        prompt,
        config: {
          systemInstruction: "You are a senior Amazon FBA product teardown specialist analyzing competitor vulnerabilities across all departments (Grocery, Health & Household, Beauty, Pet, Hardware, etc.). Tailor all weaknesses, listing gaps, and differentiation strategies specifically to the product's category and materials.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              targetProduct: { type: Type.STRING },
              estimatedMonthlySales: { type: Type.NUMBER },
              vulnerabilityScore: { type: Type.NUMBER, description: "0-100 score where 100 means extremely vulnerable" },
              weaknesses: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    area: { type: Type.STRING },
                    evidence: { type: Type.STRING },
                    exploitStrategy: { type: Type.STRING },
                  },
                  required: ["area", "evidence", "exploitStrategy"],
                },
              },
              listingGaps: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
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
      console.warn("Gemini API error in competitor audit, returning synthesized fallback:", error);
      const fallbackAudit = generateCategoryAwareAudit(asinOrTitle, category);
      competitorAuditCache.set(cacheKey, fallbackAudit);
      return res.json({ success: true, data: fallbackAudit, synthesized: true });
    }
  };

  app.post("/api/audit-competitor", createAiRateLimiter(30), validateBody(auditCompetitorSchema), handleCompetitorAudit);
  app.post("/api/asin/teardown", createAiRateLimiter(30), validateBody(auditCompetitorSchema), handleCompetitorAudit);

  // Live Amazon Taxonomy Extraction Endpoint
  app.get("/api/amazon/taxonomy", validateQuery(taxonomyQuerySchema), async (req: Request, res: Response) => {
    const rawTldOrMarketplace = String(req.query.tld || req.query.marketplace || "US").trim();
    const loc = getMarketplaceLocalization(rawTldOrMarketplace);

    if (loc && ALLOWED_AMAZON_DOMAINS.has(loc.domain)) {
      try {
        const siteDirUrl = `https://www.${loc.domain}/gp/site-directory`;
        const fetchRes = await fetch(siteDirUrl, {
          headers: getRotatingBrowserHeaders(loc.marketplace, "document"),
          signal: AbortSignal.timeout(4000)
        });

        if (fetchRes.ok) {
          const html = await fetchRes.text();
          const extracted = parseAmazonDirectoryHtml(html, loc.domain);
          if (extracted && extracted.length > 0) {
            return res.json({
              success: true,
              tld: loc.domain.replace(/^amazon\./, ''),
              domain: loc.domain,
              marketplace: loc.marketplace,
              live: true,
              taxonomy: extracted,
              timestamp: new Date().toISOString()
            });
          }
        }
      } catch (err) {
        // Graceful fallback to default taxonomy tree
      }
    }

    return res.json({
      success: true,
      tld: loc ? loc.domain.replace(/^amazon\./, '') : 'com',
      domain: loc ? loc.domain : 'amazon.com',
      marketplace: loc ? loc.marketplace : 'US',
      live: false,
      taxonomy: DEFAULT_AMAZON_TAXONOMY,
      timestamp: new Date().toISOString()
    });
  });

  // AI Listing Optimizer Endpoint with Input Validation & Rate Limiting
  app.post("/api/generate-listing", createAiRateLimiter(30), validateBody(generateListingSchema), async (req, res) => {
    const requestedWorkspaceId = String(req.body?.workspaceId || req.headers['x-workspace-id'] || req.query?.workspaceId || '').trim();
    if (requestedWorkspaceId) {
      const authHeader = req.headers.authorization;
      let userId: string | null = null;
      if (serverSupabase && authHeader && authHeader.startsWith('Bearer ')) {
        const token = authHeader.substring(7);
        const { data: { user }, error } = await serverSupabase.auth.getUser(token);
        if (user && !error) userId = user.id;
      }
      if (!userId) {
        return res.status(401).json({
          success: false,
          error: "Authentication required for workspace-scoped operations."
        });
      }
      const isAuthorized = await checkWorkspaceAuthorization(userId, requestedWorkspaceId);
      if (!isAuthorized) {
        return res.status(403).json({
          success: false,
          error: "Forbidden: You do not have authorization to access or perform operations on this workspace."
        });
      }
    }
    return res.json({ success: true, synthesized: true, source: "deterministic-math-engine" });
  });

  // Competitor Review Defect Miner Endpoint with Validation, Credit Check, 72h Caching & Rate Limiting
  app.post("/api/mine-reviews", createAiRateLimiter(30), validateBody(mineReviewsSchema), async (req, res) => {
    if (!await checkAndConsumeCredit(req, res)) return;

    const { targetProductOrAsin, category, materials } = req.body;
    const cacheKey = `reviews:${String(targetProductOrAsin || "unknown").toLowerCase().trim()}:${String(category || "all").toLowerCase()}`;

    const cachedTeardown = reviewTeardownCache.get(cacheKey);
    if (cachedTeardown) {
      return res.json({ success: true, data: cachedTeardown, fromCache: true });
    }

    const ai = getGeminiClient();
    if (!ai) {
      const fallbackReport = generateReviewTeardownAnalysis(targetProductOrAsin, category, materials);
      reviewTeardownCache.set(cacheKey, fallbackReport);
      return res.json({ success: true, data: fallbackReport, synthesized: true });
    }

    try {
      const prompt = `Conduct a rigorous Amazon Review Defect & Sentiment Teardown for product: "${targetProductOrAsin}" in category "${category || 'General'}".
Extract the top 4 recurring 1-star and 2-star customer complaints, star-impact penalties, root-cause engineering flaws, and physical manufacturing solution blueprints to fix them.
Materials: ${materials?.join(', ') || 'High grade packaging & materials'}.

Return JSON.`;

      const jsonText = await generateWithModelFallback(ai, {
        prompt,
        config: {
          systemInstruction: "You are a senior Amazon FBA product teardown specialist and quality assurance engineer analyzing customer review failure modes across all departments (Food/Grocery, Health, Beauty, Hardware, Pet, etc.). Focus on category-specific flaw modes, packaging failures, and manufacturing fixes.",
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
      console.warn("Gemini API error in /api/mine-reviews, returning synthesized fallback:", error);
      const fallbackReport = generateReviewTeardownAnalysis(targetProductOrAsin, category, materials);
      reviewTeardownCache.set(cacheKey, fallbackReport);
      return res.json({ success: true, data: fallbackReport, synthesized: true });
    }
  });

  // Backend Amazon Live SERP Scraper Endpoint with TTL Caching & Request Deduplication
  const handleLiveSerpScrape = async (req: Request, res: Response) => {
    const query = String(req.query.keyword || req.query.q || req.body.keyword || req.body.q || "").trim();
    const marketplace = String(req.query.marketplace || req.body.marketplace || "US").toUpperCase();
    const rawAlias = String(req.query.categoryAlias || req.query.alias || req.body.categoryAlias || req.body.alias || "aps").trim();
    const categoryAlias = (rawAlias !== "aps" && !rawAlias.startsWith("i=")) ? `i=${rawAlias}` : rawAlias;

    if (!query) {
      res.setHeader("X-Cache-Status", "MISS");
      return res.status(400).json({
        success: false,
        error: "Keyword is required",
        listings: []
      });
    }

    const cacheKey = generateSnapshotCacheKey(marketplace, categoryAlias, query);

    try {
      const { data, cacheStatus } = await serpSnapshotCacheManager.fetchOrDeduplicate(
        cacheKey,
        async () => {
          const loc = getMarketplaceLocalization(marketplace);
          const targetUrl = `https://www.${loc.domain}/s?k=${encodeURIComponent(query)}&i=${encodeURIComponent(categoryAlias)}`;

          const result = await executeWithAdaptiveBackoff<ScrapedListing[]>(
            async (headers) => {
              const response = await fetch(targetUrl, {
                method: "GET",
                headers,
                signal: AbortSignal.timeout(8000)
              });

              if (response.status === 503 || response.status === 429 || response.status === 403) {
                return { status: response.status, ok: false };
              }

              const html = await response.text();

              // Check for Amazon block / captcha signatures in HTML
              const isBlocked = /validateCaptcha|captcha|robot check|enter the characters you see below|type the characters you see in the image|server busy/i.test(html);
              if (isBlocked) {
                return { status: 429, ok: false, rawText: html };
              }

              const listings = parseAmazonSerpHtml(html);

              return { status: response.status, data: listings, ok: true, rawText: html };
            },
            { maxRetries: 3, baseBackoffMs: process.env.NODE_ENV === "test" ? 5 : 3500 },
            marketplace,
            "document"
          );

          if (!result.success || result.rateLimited) {
            throw new AmazonLiveBlockedException();
          }

          return {
            success: true,
            listings: result.data || [],
            query,
            marketplace,
            categoryAlias,
            timestamp: Date.now()
          };
        }
      );

      res.setHeader("X-Cache-Status", cacheStatus);
      return res.json(data);
    } catch (err: any) {
      res.setHeader("X-Cache-Status", "MISS");
      return res.status(503).json({
        success: false,
        error: "AMAZON_BLOCKED_OR_UNAVAILABLE",
        message: "Unable to connect to live Amazon endpoints. Live scraping was throttled or blocked. No mock data was generated."
      });
    }
  };

  app.get("/api/serp", validateQuery(liveSerpSchema), handleLiveSerpScrape);
  app.post("/api/serp", validateBody(liveSerpSchema), handleLiveSerpScrape);
  app.get("/api/scrape/live-serp", validateQuery(liveSerpSchema), handleLiveSerpScrape);
  app.post("/api/scrape/live-serp", validateBody(liveSerpSchema), handleLiveSerpScrape);

  // Real Amazon Live Autocomplete Proxy Handler
  const handleLiveAutocomplete = async (req: Request, res: Response) => {
    try {
      const q = String(req.query.q || req.query.keyword || req.body?.q || req.body?.keyword || "").trim();
      const marketplace = String(req.query.marketplace || req.body?.marketplace || "US").toUpperCase();
      const rawAlias = String(req.query.alias || req.query.categoryAlias || req.body?.alias || req.body?.categoryAlias || "aps").trim();

      let mappedAlias = rawAlias;
      if (rawAlias.startsWith("i=")) {
        mappedAlias = rawAlias.substring(2);
      }
      const lowerAlias = mappedAlias.toLowerCase();
      if (lowerAlias.includes("grocery") || lowerAlias.includes("food")) mappedAlias = "grocery";
      else if (lowerAlias.includes("health") || lowerAlias.includes("supplement") || lowerAlias === "hpc" || lowerAlias.includes("household")) mappedAlias = "hpc";
      else if (lowerAlias.includes("pet")) mappedAlias = "pets";
      else if (lowerAlias.includes("kitchen") || lowerAlias.includes("dining") || lowerAlias.includes("coffee") || lowerAlias.includes("barista")) mappedAlias = "kitchen";
      else if (lowerAlias.includes("tool") || lowerAlias.includes("hardware") || lowerAlias.includes("home improvement")) mappedAlias = "tools";
      else if (lowerAlias.includes("industrial") || lowerAlias.includes("scientific")) mappedAlias = "industrial";
      else if (lowerAlias.includes("beauty") || lowerAlias.includes("personal care")) mappedAlias = "beauty";

      const alias = (mappedAlias !== "aps" && !mappedAlias.startsWith("i=")) ? `i=${mappedAlias}` : mappedAlias;

      if (!q) {
        return res.json({ success: false, suggestions: [], prefix: "", live: false });
      }

      let streamerRes = await fetchLiveAutocompleteStream(q, marketplace, alias);

      // Smart Fallback: if department-specific alias returns 0 suggestions, retry with alias=aps
      if ((!streamerRes.suggestions || streamerRes.suggestions.length === 0) && alias !== "aps" && !streamerRes.rateLimited) {
        streamerRes = await fetchLiveAutocompleteStream(q, marketplace, "aps");
      }

      if (streamerRes.rateLimited || !streamerRes.success) {
        throw new AmazonLiveBlockedException();
      }

      return res.json({
        success: streamerRes.success,
        suggestions: streamerRes.suggestions || [],
        prefix: q,
        live: streamerRes.success,
        alias
      });
    } catch (error) {
      return res.status(503).json({
        success: false,
        error: "AMAZON_BLOCKED_OR_UNAVAILABLE",
        message: "Unable to connect to live Amazon endpoints. Live scraping was throttled or blocked. No mock data was generated."
      });
    }
  };

  app.get("/api/amazon-suggest", validateQuery(autocompleteQuerySchema), handleLiveAutocomplete);
  app.get("/api/amazon-autocomplete", validateQuery(autocompleteQuerySchema), handleLiveAutocomplete);

  // Global Safe Error Handling Middleware
  app.use((err: any, req: Request, res: Response, _next: NextFunction) => {
    const requestId = req.headers['x-request-id'] || 'unknown';
    console.error(`[${requestId}] Unhandled server error:`, err);
    res.status(500).json({
      success: false,
      error: 'Internal server error during request processing.',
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
