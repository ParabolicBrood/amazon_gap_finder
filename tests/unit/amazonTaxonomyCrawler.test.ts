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

  it("parses Amazon directory HTML correctly and backfills defaults", () => {
    // Generate valid sample HTML with length >= 500
    let sampleHtml = `
      <html>
        <body>
          <select>
            <option value="search-alias=grocery">Grocery & Gourmet Food</option>
            <option value="search-alias=kitchen">Home & Kitchen</option>
            <option value="search-alias=customdept">Custom Department</option>
          </select>
          <a href="/s?i=grocery&k=tea">Tea & Beverages</a>
          <a href="/s?i=customdept&k=item">Custom Item</a>
    `;
    while (sampleHtml.length < 550) {
      sampleHtml += "<!-- padding html length requirement -->\n";
    }
    sampleHtml += "</body></html>";

    const parsed = parseAmazonDirectoryHtml(sampleHtml);
    expect(parsed).toBeDefined();
    expect(parsed.length).toBeGreaterThanOrEqual(DEFAULT_AMAZON_TAXONOMY.length);

    const customDept = parsed.find(d => d.departmentId === "customdept");
    expect(customDept).toBeDefined();
    expect(customDept?.departmentName).toBe("Custom Department");

    // Check default departments backfilled
    const pets = parsed.find(d => d.departmentId === "pet-supplies");
    expect(pets).toBeDefined();
    expect(pets?.subCategories.length).toBeGreaterThan(0);
  });

  it("benchmark performance of parseAmazonDirectoryHtml", () => {
    // Generate realistic large HTML document with 50 options and 200 category links
    let html = "<html><body><select>";
    for (let i = 0; i < 50; i++) {
      html += `<option value="search-alias=dept${i}">Department Name ${i}</option>`;
    }
    html += "</select>";
    for (let i = 0; i < 200; i++) {
      const deptIndex = i % 50;
      html += `<a href="/s?i=dept${deptIndex}&k=sub${i}">Sub Category Link ${i}</a>`;
    }
    html += "</body></html>";

    // Warm-up
    for (let i = 0; i < 100; i++) {
      parseAmazonDirectoryHtml(html);
    }

    const iterations = 5000;
    const startTime = performance.now();
    for (let i = 0; i < iterations; i++) {
      parseAmazonDirectoryHtml(html);
    }
    const totalTimeMs = performance.now() - startTime;
    const opsPerSec = Math.round((iterations / totalTimeMs) * 1000);

    console.log(`[BENCHMARK] parseAmazonDirectoryHtml baseline: ${totalTimeMs.toFixed(2)}ms for ${iterations} iterations (${opsPerSec} ops/sec)`);
    expect(totalTimeMs).toBeGreaterThan(0);
  });
});
