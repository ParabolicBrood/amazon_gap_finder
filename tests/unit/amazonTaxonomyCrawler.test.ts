import { describe, it, expect, beforeEach } from "vitest";
import {
  DEFAULT_AMAZON_TAXONOMY,
  getCachedTaxonomy,
  setCachedTaxonomy,
  flattenTaxonomySubCategories,
  parseAmazonDirectoryHtml,
  extractDepartmentSeedLeads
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

  describe("parseAmazonDirectoryHtml Unit Scenarios", () => {
    it("returns DEFAULT_AMAZON_TAXONOMY when HTML input is empty, null, or under 500 chars", () => {
      expect(parseAmazonDirectoryHtml("")).toEqual(DEFAULT_AMAZON_TAXONOMY);
      expect(parseAmazonDirectoryHtml(null as unknown as string)).toEqual(DEFAULT_AMAZON_TAXONOMY);
      expect(parseAmazonDirectoryHtml("a".repeat(499))).toEqual(DEFAULT_AMAZON_TAXONOMY);
    });

    it("returns DEFAULT_AMAZON_TAXONOMY when HTML >= 500 chars contains no valid department patterns", () => {
      const padding = "<!-- " + "x".repeat(500) + " -->";
      const result = parseAmazonDirectoryHtml(`<html><body><div>No departments here</div>${padding}</body></html>`);
      expect(result).toEqual(DEFAULT_AMAZON_TAXONOMY);
    });

    it("parses department options from HTML, filtering out aps and All Departments", () => {
      const padding = "<!-- " + "x".repeat(500) + " -->";
      const html = `
        <select>
          <option value="search-alias=aps">All Departments</option>
          <option value="search-alias=custom-dept">Custom Department</option>
          <option value="search-alias=hpc">Health & Personal Care</option>
          <option value="search-alias=supplements-dept">Dietary Supplements Hub</option>
        </select>
        ${padding}
      `;

      const result = parseAmazonDirectoryHtml(html);

      const customDept = result.find(d => d.departmentId === "custom-dept");
      expect(customDept).toBeDefined();
      expect(customDept?.departmentName).toBe("Custom Department");
      expect(customDept?.isGatedPathA).toBe(false);

      const hpcDept = result.find(d => d.departmentId === "hpc");
      expect(hpcDept).toBeDefined();
      expect(hpcDept?.isGatedPathA).toBe(true);

      const suppDept = result.find(d => d.departmentId === "supplements-dept");
      expect(suppDept).toBeDefined();
      expect(suppDept?.isGatedPathA).toBe(true);

      expect(result.find(d => d.departmentId === "aps")).toBeUndefined();
    });

    it("parses links, creates departments and attaches sub-categories to existing departments", () => {
      const padding = "<!-- " + "x".repeat(500) + " -->";
      const html = `
        <select>
          <option value="search-alias=kitchen">Home & Kitchen</option>
        </select>
        <div>
          <a href="/s?i=kitchen&ref=1">Home & Kitchen</a>
          <a href="/s?i=kitchen&ref=2">Coffee Makers & Espresso</a>
          <a href="/s?i=kitchen&ref=3">Coffee Makers & Espresso</a>
          <a href="/s?i=new-alias&ref=4">New Standalone Dept</a>
          <a href="/s?i=aps&ref=5">APS Link</a>
          <a href="/s?i=kitchen&ref=6">x</a>
        </div>
        ${padding}
      `;

      const result = parseAmazonDirectoryHtml(html);

      const kitchenDept = result.find(d => d.departmentId === "kitchen");
      expect(kitchenDept).toBeDefined();
      expect(kitchenDept?.subCategories.length).toBeGreaterThan(0);

      const coffeeSub = kitchenDept?.subCategories.find(s => s.name === "Coffee Makers & Espresso");
      expect(coffeeSub).toBeDefined();
      expect(coffeeSub?.id).toBe("kitchen-coffee-makers-espresso");
      expect(coffeeSub?.path).toBe("Home & Kitchen -> Coffee Makers & Espresso");

      // Test duplicate prevention: should only have 1 entry for Coffee Makers & Espresso
      const matchingSubs = kitchenDept?.subCategories.filter(s => s.name === "Coffee Makers & Espresso");
      expect(matchingSubs?.length).toBe(1);

      // New Standalone Dept created via link
      const newDept = result.find(d => d.departmentId === "new-alias");
      expect(newDept).toBeDefined();
      expect(newDept?.departmentName).toBe("New Standalone Dept");
    });

    it("merges extracted departments with default taxonomy backfilling missing defaults and default subcategories", () => {
      const padding = "<!-- " + "x".repeat(500) + " -->";
      // Extract 'grocery' department with no subcategories in HTML
      const html = `
        <select>
          <option value="search-alias=grocery">Grocery & Gourmet Food</option>
        </select>
        ${padding}
      `;

      const result = parseAmazonDirectoryHtml(html);

      // Verify default departments like 'kitchen' and 'tools' were backfilled
      expect(result.find(d => d.departmentId === "kitchen")).toBeDefined();
      expect(result.find(d => d.departmentId === "tools")).toBeDefined();

      // Verify 'grocery' had its default subcategories backfilled because extracted list was empty
      const grocery = result.find(d => d.departmentId === "grocery");
      expect(grocery).toBeDefined();
      expect(grocery?.subCategories.length).toBeGreaterThan(0);
      expect(grocery?.subCategories[0].name).toBe("Beverages");
    });
  });

  describe("extractDepartmentSeedLeads Unit Scenarios", () => {
    it("extracts unique lowercase seed leads from department subcategories", () => {
      const grocery = DEFAULT_AMAZON_TAXONOMY.find(d => d.departmentId === "grocery")!;
      const seeds = extractDepartmentSeedLeads(grocery);
      expect(seeds.length).toBeGreaterThan(0);
      expect(seeds).toContain("beverages");
      expect(seeds).toContain("herbal teas");
    });

    it("returns empty array for invalid or empty department", () => {
      expect(extractDepartmentSeedLeads(null as unknown as any)).toEqual([]);
      expect(extractDepartmentSeedLeads({ departmentId: "test", departmentName: "Test", searchAlias: "test", subCategories: [] })).toEqual([]);
    });
  });
});
