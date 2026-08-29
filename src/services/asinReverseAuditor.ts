// src/services/asinReverseAuditor.ts
// Strict Live Product & Review Extraction ASIN Reverse Auditor Engine

import { CompetitorAudit } from "../types";
import { autoDetectCategory } from "../utils/categoryDetector";
import { getLocalizedBrowserHeaders } from "./clientLiveScraper";
import {
  classifyProductDomain,
  extractReviewSentimentClusters,
  ReviewComplaintCluster
} from "./reviewDefectMiningEngine";

export interface ScrapedAmazonProduct {
  asin: string;
  title: string;
  brand: string;
  category: string;
  price: number;
  rating: number;
  reviewCount: number;
  bulletPoints: string[];
}

export interface AsinLiveTeardownResult extends CompetitorAudit {
  status: 'SUCCESS' | 'LIVE_TEARDOWN_UNAVAILABLE';
  error?: string;
  asin?: string;
  category?: string;
  scrapedReviewsCount?: number;
  scrapedReviewSnippets?: string[];
}

/**
 * Extracts real product details from Amazon product page HTML.
 */
export function parseAmazonProductPageHtml(html: string, asin: string): ScrapedAmazonProduct | null {
  if (!html || html.length < 50) return null;

  let title = "";
  let brand = "";
  let category = "";
  let price = 0;
  let rating = 0;
  let reviewCount = 0;
  const bulletPoints: string[] = [];

  if (typeof DOMParser !== "undefined") {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, "text/html");

    // Title
    const titleEl = doc.querySelector("#productTitle, h1#title, #title span");
    if (titleEl) title = titleEl.textContent?.trim() || "";

    // Brand
    const brandEl = doc.querySelector("a#bylineInfo, #bylineInfo, tr.po-brand td.po-break-word span");
    if (brandEl) brand = brandEl.textContent?.replace(/Brand:|Visit the|Store/gi, "").trim() || "";

    // Category / Breadcrumbs
    const breadcrumbEls = doc.querySelectorAll("#wayfinding-breadcrumbs_feature_div ul li a, #nav-subnav .nav-a");
    const breadcrumbs = Array.from(breadcrumbEls).map(el => el.textContent?.trim() || "").filter(Boolean);
    if (breadcrumbs.length > 0) {
      category = breadcrumbs[0];
    }

    // Price
    const priceEl = doc.querySelector(".a-price .a-offscreen, #priceblock_ourprice, #price_inside_buybox");
    if (priceEl && priceEl.textContent) {
      const p = parseFloat(priceEl.textContent.replace(/[^0-9.]/g, ""));
      if (!isNaN(p)) price = p;
    }

    // Rating
    const ratingEl = doc.querySelector("#acrPopover, span.a-icon-alt");
    if (ratingEl) {
      const text = ratingEl.getAttribute("title") || ratingEl.textContent || "";
      const m = text.match(/([\d.]+)\s*out\s*of/i);
      if (m) rating = parseFloat(m[1]) || 0;
    }

    // Review count
    const reviewEl = doc.querySelector("#acrCustomerReviewText");
    if (reviewEl && reviewEl.textContent) {
      const rc = parseInt(reviewEl.textContent.replace(/[^0-9]/g, ""), 10);
      if (!isNaN(rc)) reviewCount = rc;
    }

    // Bullet points
    const bulletEls = doc.querySelectorAll("#feature-bullets ul li span.a-list-item");
    bulletEls.forEach(el => {
      const txt = el.textContent?.trim();
      if (txt && txt.length > 5) bulletPoints.push(txt);
    });
  } else {
    // Node.js Regex Fallback
    const titleMatch = /id=["']productTitle["'][^>]*>([\s\S]*?)<\/span>/i.exec(html) || /<h1[^>]*id=["']title["'][^>]*>([\s\S]*?)<\/h1>/i.exec(html);
    if (titleMatch) {
      title = titleMatch[1].replace(/<[^>]*>/g, "").trim();
    }

    const brandMatch = /id=["']bylineInfo["'][^>]*>([\s\S]*?)<\/a>/i.exec(html);
    if (brandMatch) {
      brand = brandMatch[1].replace(/<[^>]*>/g, "").replace(/Brand:|Visit the|Store/gi, "").trim();
    }

    const breadcrumbMatch = /class=["'][^"']*breadcrumb[^"']*["'][\s\S]*?<\/ul>/i.exec(html);
    if (breadcrumbMatch) {
      const crumbs = breadcrumbMatch[0].match(/<a[^>]*>([\s\S]*?)<\/a>/gi);
      if (crumbs && crumbs.length > 0) {
        category = crumbs[0].replace(/<[^>]*>/g, "").trim();
      }
    }

    const priceMatch = /class=["'][^"']*a-price[^"']*["'][\s\S]*?class=["'][^"']*a-offscreen[^"']*["']>([^<]+)<\/span>/i.exec(html);
    if (priceMatch) {
      const p = parseFloat(priceMatch[1].replace(/[^0-9.]/g, ""));
      if (!isNaN(p)) price = p;
    }

    const ratingMatch = /id=["']acrPopover["'][^>]*title=["']([\d.]+)\s*out\s*of/i.exec(html) || /class=["'][^"']*a-icon-alt[^"']*["']>([\d.]+)\s*out\s*of/i.exec(html);
    if (ratingMatch) {
      rating = parseFloat(ratingMatch[1]) || 0;
    }

    const reviewMatch = /id=["']acrCustomerReviewText["'][^>]*>([^<]+)<\/span>/i.exec(html);
    if (reviewMatch) {
      reviewCount = parseInt(reviewMatch[1].replace(/[^0-9]/g, ""), 10) || 0;
    }

    const bulletsMatch = html.match(/class=["'][^"']*a-list-item[^"']*["']>([\s\S]*?)<\/span>/gi);
    if (bulletsMatch) {
      bulletsMatch.slice(0, 10).forEach(b => {
        const txt = b.replace(/<[^>]*>/g, "").trim();
        if (txt.length > 15) bulletPoints.push(txt);
      });
    }
  }

  if (!title) return null;

  if (!category) {
    category = autoDetectCategory(title);
  }

  return {
    asin,
    title,
    brand: brand || title.split(" ")[0] || "Generic",
    category,
    price,
    rating,
    reviewCount,
    bulletPoints
  };
}

/**
 * Extracts customer critical review bodies from Amazon reviews HTML page.
 */
export function parseAmazonCriticalReviewsHtml(html: string): string[] {
  const reviews: string[] = [];

  if (!html || html.length < 50) return reviews;

  if (typeof DOMParser !== "undefined") {
    const parser = new DOMParser();
    const doc = parser.parseFromString(html, "text/html");

    const reviewEls = doc.querySelectorAll('span[data-hook="review-body"], .review-text-content span');
    reviewEls.forEach(el => {
      const txt = el.textContent?.trim();
      if (txt && txt.length > 10) {
        reviews.push(txt);
      }
    });
  } else {
    // Node.js Regex Fallback
    const matches = html.match(/data-hook=["']review-body["'][^>]*>([\s\S]*?)<\/span>/gi) || html.match(/class=["'][^"']*review-text-content[^"']*["'][^>]*>([\s\S]*?)<\/span>/gi);
    if (matches) {
      matches.forEach(m => {
        const txt = m.replace(/<[^>]*>/g, "").trim();
        if (txt.length > 10) {
          reviews.push(txt);
        }
      });
    }
  }

  return reviews;
}

/**
 * Fetches live Amazon product details for an ASIN.
 */
export async function fetchLiveAmazonProductDetails(asin: string): Promise<ScrapedAmazonProduct | null> {
  const targetUrl = `https://www.amazon.com/dp/${asin}`;
  try {
    const res = await fetch(targetUrl, {
      method: "GET",
      headers: getLocalizedBrowserHeaders("US"),
      signal: AbortSignal.timeout(6000)
    });
    if (!res.ok) return null;
    const html = await res.text();
    if (/validateCaptcha|captcha|robot check|enter the characters/i.test(html)) {
      return null;
    }
    return parseAmazonProductPageHtml(html, asin);
  } catch (err) {
    return null;
  }
}

/**
 * Fetches live critical (1-star & 2-star) reviews for an ASIN.
 */
export async function fetchLiveAmazonCriticalReviews(asin: string): Promise<string[]> {
  const targetUrl = `https://www.amazon.com/product-reviews/${asin}/?filterByStar=critical`;
  try {
    const res = await fetch(targetUrl, {
      method: "GET",
      headers: getLocalizedBrowserHeaders("US"),
      signal: AbortSignal.timeout(6000)
    });
    if (!res.ok) return [];
    const html = await res.text();
    if (/validateCaptcha|captcha|robot check|enter the characters/i.test(html)) {
      return [];
    }
    return parseAmazonCriticalReviewsHtml(html);
  } catch (err) {
    return [];
  }
}

/**
 * Formulates dynamic category-aware exploitation strategies and bundling attacks strictly from extracted review defects.
 */
export function buildDynamicStrategyFromDefects(
  productTitle: string,
  category: string,
  clusters: ReviewComplaintCluster[]
): {
  weaknesses: { area: string; evidence: string; exploitStrategy: string }[];
  listingGaps: string[];
  recommendedBundlingOrImprovement: string;
  unfairAdvantageAngles: string[];
} {
  const domain = classifyProductDomain(productTitle, category);

  const weaknesses = clusters.map((c) => {
    const quote = c.sampleQuotes[0] || `${c.frequencyPercent}% of negative reviews report ${c.category.toLowerCase()} issues.`;
    return {
      area: c.category,
      evidence: quote,
      exploitStrategy: c.manufacturingSolutionSpec
    };
  });

  const listingGaps: string[] = [];
  clusters.forEach(c => {
    listingGaps.push(`Listing lacks clear callout resolving "${c.category}" complaints (${c.frequencyPercent}% impact)`);
  });

  let recommendedBundlingOrImprovement = "";
  let unfairAdvantageAngles: string[] = [];

  if (domain === 'INGESTIBLE_FOOD_POWDER') {
    listingGaps.push("Missing 3rd-party COA / purity testing infographic");
    listingGaps.push("No cold-water solubility & instant mixability demonstration video");
    listingGaps.push("Lacks Subscribe & Save velocity reorder option");

    recommendedBundlingOrImprovement = "Pyramid unbleached tea bags + resealable oxygen-barrier foil pouch + moisture desiccant & long-handled micro-scoop.";

    unfairAdvantageAngles = clusters.map(c => c.differentiationAngle);
    unfairAdvantageAngles.push("Capture recurring consumable demand with 15-20% Subscribe & Save discount");
  } else if (domain === 'BEAUTY_PERSONAL_CARE') {
    listingGaps.push("No clinical trial hydration or absorbency infographic");
    listingGaps.push("Missing airless vacuum pump dispensing demonstration video");

    recommendedBundlingOrImprovement = "Airless vacuum pump bottle + travel mini bottle + hypoallergenic applicator pad.";
    unfairAdvantageAngles = clusters.map(c => c.differentiationAngle);
  } else if (domain === 'PET_SUPPLIES') {
    listingGaps.push("Missing dog breed feeding & size matrix");
    listingGaps.push("No video showing palatability test with real animals");

    recommendedBundlingOrImprovement = "100% Freeze-Dried Single Ingredient + Re-Sealable Moisture-Lock Zip Bag.";
    unfairAdvantageAngles = clusters.map(c => c.differentiationAngle);
  } else if (domain === 'HARDWARE_DURABLE') {
    listingGaps.push("No 3D exploded mechanical diagram showing structural reinforcement");
    listingGaps.push("Missing installation video and exact fitment dimensions");

    recommendedBundlingOrImprovement = "Solid forged metal version + high-torque setup tools + shockproof EVA case.";
    unfairAdvantageAngles = clusters.map(c => c.differentiationAngle);
  } else {
    listingGaps.push("Missing exact dimensions & fitment infographic causing returns");
    listingGaps.push("No mobile-optimized comparison chart in A+ Content");

    recommendedBundlingOrImprovement = "Upgraded high-density build + custom protective casing.";
    unfairAdvantageAngles = clusters.map(c => c.differentiationAngle);
  }

  return {
    weaknesses,
    listingGaps,
    recommendedBundlingOrImprovement,
    unfairAdvantageAngles
  };
}

/**
 * Strict Live ASIN Teardown Auditor function (`asinReverseAuditor`).
 * Enforces ZERO synthetic mock data on scraper or network failures.
 */
export async function asinReverseAuditor(
  asinOrTitle: string,
  userCategory?: string,
  scrapedProductFixture?: ScrapedAmazonProduct | null,
  scrapedReviewsFixture?: string[]
): Promise<AsinLiveTeardownResult> {
  const cleanInput = (asinOrTitle || "").trim();
  const asinMatch = cleanInput.match(/\b([A-Z0-9]{10})\b/i);
  const asin = asinMatch ? asinMatch[1].toUpperCase() : null;

  let productDetails: ScrapedAmazonProduct | null = scrapedProductFixture || null;
  let criticalReviews: string[] = scrapedReviewsFixture || [];

  if (asin && !scrapedProductFixture && !scrapedReviewsFixture) {
    // Fetch live product and critical reviews in parallel
    const [fetchedProduct, fetchedReviews] = await Promise.all([
      fetchLiveAmazonProductDetails(asin),
      fetchLiveAmazonCriticalReviews(asin)
    ]);

    productDetails = fetchedProduct;
    criticalReviews = fetchedReviews;
  }

  // If scraping failed or no reviews/product details exist and no fixture was provided
  if (!productDetails || criticalReviews.length === 0) {
    const targetAsin = asin || cleanInput;
    const detectedCat = autoDetectCategory(cleanInput, userCategory);

    return {
      status: 'LIVE_TEARDOWN_UNAVAILABLE',
      error: `Unable to fetch live reviews for ASIN ${targetAsin}. Amazon blocked the review request or no critical reviews exist.`,
      asin: targetAsin,
      targetProduct: productDetails?.title || cleanInput,
      category: productDetails?.category || detectedCat,
      estimatedMonthlySales: productDetails ? Math.round((productDetails.reviewCount || 50) * 1.5) : 0,
      vulnerabilityScore: 0,
      weaknesses: [],
      listingGaps: [],
      recommendedBundlingOrImprovement: "",
      targetPriceToDisrupt: productDetails?.price || 0,
      estimatedBreakEvenPpc: 0,
      unfairAdvantageAngles: [],
      scrapedReviewsCount: 0,
      scrapedReviewSnippets: []
    };
  }

  const detectedCategory = productDetails.category || autoDetectCategory(productDetails.title, userCategory);
  const clusters = extractReviewSentimentClusters(criticalReviews, detectedCategory, productDetails.title);
  const strategy = buildDynamicStrategyFromDefects(productDetails.title, detectedCategory, clusters);

  // Calculate vulnerability score from scraped clusters
  const vulnerabilityScore = Math.min(
    95,
    Math.max(40, Math.round(clusters.reduce((acc, c) => acc + c.frequencyPercent * 0.8, 20)))
  );

  return {
    status: 'SUCCESS',
    asin: productDetails.asin,
    targetProduct: productDetails.title,
    category: detectedCategory,
    estimatedMonthlySales: Math.round((productDetails.reviewCount || 100) * 1.8),
    vulnerabilityScore,
    weaknesses: strategy.weaknesses,
    listingGaps: strategy.listingGaps,
    recommendedBundlingOrImprovement: strategy.recommendedBundlingOrImprovement,
    targetPriceToDisrupt: productDetails.price ? Number((productDetails.price * 0.95).toFixed(2)) : 24.99,
    estimatedBreakEvenPpc: 0.85,
    unfairAdvantageAngles: strategy.unfairAdvantageAngles,
    scrapedReviewsCount: criticalReviews.length,
    scrapedReviewSnippets: criticalReviews
  };
}
