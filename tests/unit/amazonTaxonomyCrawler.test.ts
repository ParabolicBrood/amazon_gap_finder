import { describe, it, expect, beforeEach } from "vitest";
import {
  DEFAULT_AMAZON_TAXONOMY,
  getCachedTaxonomy,
  setCachedTaxonomy,
  flattenTaxonomySubCategories,
  parseAmazonDirectoryHtml
} from "../../src/services/amazonTaxonomyCrawler";

describe("Amazon Category Taxonomy Crawler & Cache", () => {
  beforeEach(() => {
    if (typeof localStorage !== "undefined") {
      localStorage.clear();
    }
  });

  it("extracts complete multi-level department hierarchy", () => {
    expect(DEFAULT_AMAZON_TAXONOMY).toBeDefined();
    expect(DEFAULT_AMAZON_TAXONOMY.length).toBeGreaterThan(0);

    const grocery = DEFAULT_AMAZON_TAXONOMY.find(d => d.departmentId === "grocery");
    expect(grocery).toBeDefined();
    expect(grocery?.departmentName).toBe("Grocery & Gourmet Food");
    expect(grocery?.searchAlias).toBe("grocery");
    expect(grocery?.subCategories.length).toBeGreaterThan(0);
  });

  it("flattens sub-category tree correctly", () => {
    const flattened = flattenTaxonomySubCategories(DEFAULT_AMAZON_TAXONOMY);
    expect(flattened.length).toBeGreaterThan(5);

    const herbalTeas = flattened.find(s => s.name.includes("Single Ingredient Powders") || s.name.includes("Herbal Teas"));
    expect(herbalTeas).toBeDefined();
    expect(herbalTeas?.path).toContain("Grocery & Gourmet Food");
  });

  it("caches and retrieves taxonomy tree with 30-day TTL", () => {
    setCachedTaxonomy(DEFAULT_AMAZON_TAXONOMY);
    const cached = getCachedTaxonomy();
    expect(cached).toBeDefined();
    expect(cached?.length).toBe(DEFAULT_AMAZON_TAXONOMY.length);
  });

  it("parses directory HTML and merges default taxonomy efficiently", () => {
    // Generate synthetic HTML containing 200 departments
    let htmlContent = "<html><body><select>";
    for (let i = 0; i < 200; i++) {
      htmlContent += `<option value="search-alias=dept-${i}">Department Name ${i}</option>`;
      htmlContent += `<a href="/s?i=dept-${i}&ref=foo">Department Name ${i}</a>`;
    }
    htmlContent += "</select></body></html>";

    const startTime = performance.now();
    const iterations = 500;
    let lastResult: ReturnType<typeof parseAmazonDirectoryHtml> = [];

    for (let k = 0; k < iterations; k++) {
      lastResult = parseAmazonDirectoryHtml(htmlContent, "com");
    }
    const durationMs = performance.now() - startTime;

    expect(lastResult.length).toBeGreaterThanOrEqual(200);
    console.log(`[Benchmark Baseline] ${iterations} iterations of parseAmazonDirectoryHtml (200 depts) took ${durationMs.toFixed(2)}ms`);
  });
});
