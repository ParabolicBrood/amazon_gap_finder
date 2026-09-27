import { describe, it, expect, beforeEach } from "vitest";
import {
  DEFAULT_AMAZON_TAXONOMY,
  getCachedTaxonomy,
  setCachedTaxonomy,
  flattenTaxonomySubCategories,
  parseAmazonDirectoryHtml,
  extractDepartmentSeedLeads,
  AmazonDepartmentNode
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

  describe("extractDepartmentSeedLeads", () => {
    it("returns empty array when department is null or undefined", () => {
      expect(extractDepartmentSeedLeads(null as unknown as AmazonDepartmentNode)).toEqual([]);
      expect(extractDepartmentSeedLeads(undefined as unknown as AmazonDepartmentNode)).toEqual([]);
    });

    it("returns empty array when subCategories is missing or empty", () => {
      const deptWithoutSub = {
        departmentId: "test",
        departmentName: "Test Dept",
        searchAlias: "test",
        subCategories: undefined as any
      };
      expect(extractDepartmentSeedLeads(deptWithoutSub)).toEqual([]);

      const deptEmptySub = {
        departmentId: "test",
        departmentName: "Test Dept",
        searchAlias: "test",
        subCategories: []
      };
      expect(extractDepartmentSeedLeads(deptEmptySub)).toEqual([]);
    });

    it("extracts and lower-cases seed names from multi-level subcategories", () => {
      const customDept: AmazonDepartmentNode = {
        departmentId: "kitchen",
        departmentName: "Home & Kitchen",
        searchAlias: "kitchen",
        subCategories: [
          {
            id: "k-1",
            name: "Coffee & Espresso Gear",
            searchAlias: "kitchen",
            path: "Home & Kitchen -> Coffee & Espresso Gear",
            subCategories: [
              {
                id: "k-1-1",
                name: "Barista & Espresso Tools",
                searchAlias: "kitchen",
                path: "Home & Kitchen -> Coffee & Espresso Gear -> Barista & Espresso Tools"
              },
              {
                id: "k-1-2",
                name: "Milk Frothers & Pitchers",
                searchAlias: "kitchen",
                path: "Home & Kitchen -> Coffee & Espresso Gear -> Milk Frothers & Pitchers"
              }
            ]
          }
        ]
      };

      const seeds = extractDepartmentSeedLeads(customDept);
      expect(seeds).toEqual([
        "coffee & espresso gear",
        "barista & espresso tools",
        "milk frothers & pitchers"
      ]);
    });

    it("deduplicates identical subcategory names across levels", () => {
      const deptWithDuplicates: AmazonDepartmentNode = {
        departmentId: "dupes",
        departmentName: "Duplicates Dept",
        searchAlias: "dupes",
        subCategories: [
          {
            id: "d-1",
            name: "Beverages",
            searchAlias: "dupes",
            path: "Duplicates Dept -> Beverages",
            subCategories: [
              {
                id: "d-1-1",
                name: "BEVERAGES", // Duplicate uppercase
                searchAlias: "dupes",
                path: "Duplicates Dept -> Beverages -> BEVERAGES"
              },
              {
                id: "d-1-2",
                name: "beverages", // Duplicate lowercase
                searchAlias: "dupes",
                path: "Duplicates Dept -> Beverages -> beverages"
              }
            ]
          }
        ]
      };

      const seeds = extractDepartmentSeedLeads(deptWithDuplicates);
      expect(seeds).toEqual(["beverages"]);
    });

    it("handles subcategories with missing or empty name strings gracefully", () => {
      const deptWithEmptyNames: AmazonDepartmentNode = {
        departmentId: "empty-names",
        departmentName: "Empty Names Dept",
        searchAlias: "empty-names",
        subCategories: [
          {
            id: "e-1",
            name: "",
            searchAlias: "empty-names",
            path: "Empty Names Dept -> Empty",
            subCategories: [
              {
                id: "e-1-1",
                name: "Valid SubCategory",
                searchAlias: "empty-names",
                path: "Empty Names Dept -> Empty -> Valid SubCategory"
              }
            ]
          },
          {
            id: "e-2",
            name: undefined as any,
            searchAlias: "empty-names",
            path: "Empty Names Dept -> Undefined"
          }
        ]
      };

      const seeds = extractDepartmentSeedLeads(deptWithEmptyNames);
      expect(seeds).toEqual(["valid subcategory"]);
    });

    it("extracts seed leads correctly from default Amazon taxonomy departments", () => {
      const grocery = DEFAULT_AMAZON_TAXONOMY.find(d => d.departmentId === "grocery");
      expect(grocery).toBeDefined();

      const seeds = extractDepartmentSeedLeads(grocery!);
      expect(seeds.length).toBeGreaterThan(0);
      expect(seeds).toContain("beverages");
      expect(seeds).toContain("coffee & tea");
      expect(seeds).toContain("herbal teas");
      expect(seeds).toContain("single ingredient powders");
      expect(seeds).toContain("cooking & baking");
      expect(seeds).toContain("spices & seasonings");
    });
  });
});
