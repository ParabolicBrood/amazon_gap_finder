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

  describe("parseAmazonDirectoryHtml", () => {
    it("returns DEFAULT_AMAZON_TAXONOMY when HTML is empty, missing, or less than 500 characters", () => {
      expect(parseAmazonDirectoryHtml("")).toEqual(DEFAULT_AMAZON_TAXONOMY);
      expect(parseAmazonDirectoryHtml("<html><body>Short html</body></html>")).toEqual(DEFAULT_AMAZON_TAXONOMY);

      const shortHtml = "a".repeat(499);
      expect(parseAmazonDirectoryHtml(shortHtml)).toEqual(DEFAULT_AMAZON_TAXONOMY);
    });

    it("returns DEFAULT_AMAZON_TAXONOMY when HTML is >= 500 characters but contains no department options or links", () => {
      const dummyHtml = "<!-- filler text -->".repeat(30) + "<html><body><div>No search options or links here</div></body></html>";
      expect(dummyHtml.length).toBeGreaterThanOrEqual(500);
      expect(parseAmazonDirectoryHtml(dummyHtml)).toEqual(DEFAULT_AMAZON_TAXONOMY);
    });

    it("parses department options and sets gated flags correctly", () => {
      const html = `
        <!-- filler padding to exceed 500 char length threshold -->
        ${"<!-- padding -->\n".repeat(30)}
        <select name="url">
          <option value="search-alias=aps">All Departments</option>
          <option value="search-alias=grocery">Grocery & Gourmet Food</option>
          <option value="search-alias=hpc">Health & Household</option>
          <option value="search-alias=supplements-dept">Nutritional Supplements</option>
          <option value="search-alias=custom-dept">Custom Department</option>
        </select>
      `;

      const parsed = parseAmazonDirectoryHtml(html, "com");

      // Check skipped options (aps / All Departments)
      expect(parsed.some(d => d.departmentId === "aps")).toBe(false);

      // Check Grocery
      const grocery = parsed.find(d => d.departmentId === "grocery");
      expect(grocery).toBeDefined();
      expect(grocery?.departmentName).toBe("Grocery & Gourmet Food");
      expect(grocery?.isGatedPathA).toBe(false);

      // Check HPC gated flag (search-alias=hpc)
      const hpc = parsed.find(d => d.departmentId === "hpc");
      expect(hpc).toBeDefined();
      expect(hpc?.isGatedPathA).toBe(true);

      // Check supplement gated flag (raw name contains supplement)
      const supplements = parsed.find(d => d.departmentId === "supplements-dept");
      expect(supplements).toBeDefined();
      expect(supplements?.isGatedPathA).toBe(true);

      // Check custom department
      const custom = parsed.find(d => d.departmentId === "custom-dept");
      expect(custom).toBeDefined();
      expect(custom?.departmentName).toBe("Custom Department");
    });

    it("parses department links and extracts subcategories", () => {
      const html = `
        <!-- padding to exceed 500 characters -->
        ${"<!-- padding -->\n".repeat(30)}
        <div class="nav-directory">
          <option value="search-alias=kitchen">Home & Kitchen</option>
          <a href="/s?i=kitchen&ref=nav_top">Home & Kitchen</a>
          <a href="/s?i=kitchen&node=123">Cookware & Dining</a>
          <a href="/s?i=kitchen&node=124">Bakeware</a>
          <a href="/s?i=kitchen&node=124">Bakeware</a> <!-- duplicate -->
          <a href="/s?i=automotive&ref=nav_auto">Automotive Supplies</a>
        </div>
      `;

      const parsed = parseAmazonDirectoryHtml(html, "com");

      const kitchen = parsed.find(d => d.departmentId === "kitchen");
      expect(kitchen).toBeDefined();
      expect(kitchen?.departmentName).toBe("Home & Kitchen");

      // Subcategories under kitchen from links with different names
      expect(kitchen?.subCategories).toBeDefined();
      const subNames = kitchen?.subCategories.map(s => s.name);
      expect(subNames).toContain("Cookware & Dining");
      expect(subNames).toContain("Bakeware");

      // Check duplicate removal
      const bakewareCount = kitchen?.subCategories.filter(s => s.name === "Bakeware").length;
      expect(bakewareCount).toBe(1);

      // Verify subcategory path formatting
      const cookwareSub = kitchen?.subCategories.find(s => s.name === "Cookware & Dining");
      expect(cookwareSub?.path).toBe("Home & Kitchen -> Cookware & Dining");
      expect(cookwareSub?.searchAlias).toBe("kitchen");

      // Verify new department created directly from link
      const auto = parsed.find(d => d.departmentId === "automotive");
      expect(auto).toBeDefined();
      expect(auto?.departmentName).toBe("Automotive Supplies");
    });

    it("merges custom extracted departments with default taxonomy subcategories", () => {
      const html = `
        <!-- padding -->
        ${"<!-- padding -->\n".repeat(30)}
        <select name="url">
          <option value="search-alias=grocery">Grocery & Gourmet Food</option>
          <option value="search-alias=electronics">Electronics</option>
        </select>
      `;

      const parsed = parseAmazonDirectoryHtml(html, "com");

      // Grocery was matched in HTML with no links, so subcategories should be backfilled from DEFAULT_AMAZON_TAXONOMY
      const grocery = parsed.find(d => d.departmentId === "grocery");
      expect(grocery).toBeDefined();
      expect(grocery?.subCategories.length).toBeGreaterThan(0);

      // Default departments missing from HTML (e.g., kitchen) should be included in merged result
      const kitchen = parsed.find(d => d.departmentId === "kitchen");
      expect(kitchen).toBeDefined();

      // Custom department missing from default taxonomy (electronics) should be present
      const electronics = parsed.find(d => d.departmentId === "electronics");
      expect(electronics).toBeDefined();
      expect(electronics?.departmentName).toBe("Electronics");
    });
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
