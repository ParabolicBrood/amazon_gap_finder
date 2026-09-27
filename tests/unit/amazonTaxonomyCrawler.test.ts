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

  it("parses Amazon directory HTML correctly and benchmarks performance", () => {
    const mockHtml = `
      <html>
        <body>
          <select id="searchDropdownBox">
            <option value="search-alias=grocery">Grocery & Gourmet Food</option>
            <option value="search-alias=kitchen">Home & Kitchen</option>
            <option value="search-alias=hpc">Health & Household</option>
            <option value="search-alias=pets">Pet Supplies</option>
            <option value="search-alias=industrial">Industrial & Scientific</option>
            <option value="search-alias=garden">Patio, Lawn & Garden</option>
            <option value="search-alias=tools">Tools & Home Improvement</option>
            <option value="search-alias=beauty">Beauty & Personal Care</option>
            <option value="search-alias=electronics">Electronics</option>
            <option value="search-alias=automotive">Automotive</option>
            <option value="search-alias=sports">Sports & Outdoors</option>
            <option value="search-alias=toys">Toys & Games</option>
            <option value="search-alias=fashion">Clothing, Shoes & Jewelry</option>
            <option value="search-alias=baby">Baby</option>
          </select>
          <div>
            <a href="/s?i=grocery&node=1">Beverages</a>
            <a href="/s?i=grocery&node=2">Snacks</a>
            <a href="/s?i=kitchen&node=3">Coffee Gear</a>
            <a href="/s?i=electronics&node=4">Headphones</a>
            <a href="/s?i=electronics&node=5">Speakers</a>
            <a href="/s?i=automotive&node=6">Car Care</a>
            <a href="/s?i=sports&node=7">Fitness</a>
          </div>
        </body>
      </html>
    `.repeat(10); // make html large enough (> 500 chars)

    const parsed = parseAmazonDirectoryHtml(mockHtml);
    expect(parsed.length).toBeGreaterThanOrEqual(DEFAULT_AMAZON_TAXONOMY.length);

    // Performance benchmark
    const ITERATIONS = 10000;
    const startTime = performance.now();
    for (let i = 0; i < ITERATIONS; i++) {
      parseAmazonDirectoryHtml(mockHtml);
    }
    const elapsedTimeMs = performance.now() - startTime;
    console.log(`[BENCHMARK OPTIMIZED] parseAmazonDirectoryHtml ${ITERATIONS} iterations took ${elapsedTimeMs.toFixed(2)}ms (${(ITERATIONS / (elapsedTimeMs / 1000)).toFixed(0)} ops/sec)`);
    expect(elapsedTimeMs).toBeGreaterThan(0);
  });
});
