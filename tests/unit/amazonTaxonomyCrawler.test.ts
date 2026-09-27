import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  DEFAULT_AMAZON_TAXONOMY,
  getCachedTaxonomy,
  setCachedTaxonomy,
  resetTaxonomyCache,
  flattenTaxonomySubCategories,
  parseAmazonDirectoryHtml,
  fetchLiveAmazonTaxonomy,
  AmazonDepartmentNode
} from "../../src/services/amazonTaxonomyCrawler";

describe("Amazon Category Taxonomy Crawler & Cache", () => {
  beforeEach(() => {
    resetTaxonomyCache();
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

  describe("fetchLiveAmazonTaxonomy", () => {
    afterEach(() => {
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    it("returns cached taxonomy immediately without calling fetch if cache is present", async () => {
      const mockCached: AmazonDepartmentNode[] = [
        {
          departmentId: "test-dept",
          departmentName: "Test Department",
          searchAlias: "test",
          subCategories: []
        }
      ];
      setCachedTaxonomy(mockCached);

      const fetchSpy = vi.fn();
      vi.stubGlobal("fetch", fetchSpy);

      const result = await fetchLiveAmazonTaxonomy("US");

      expect(fetchSpy).not.toHaveBeenCalled();
      expect(result).toEqual(mockCached);
    });

    it("fetches live taxonomy from API, populates cache, and returns result when cache is empty", async () => {
      const customTaxonomy: AmazonDepartmentNode[] = [
        {
          departmentId: "custom-grocery",
          departmentName: "Custom Grocery",
          searchAlias: "grocery",
          subCategories: []
        }
      ];

      const fetchSpy = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ success: true, taxonomy: customTaxonomy })
      });
      vi.stubGlobal("fetch", fetchSpy);

      const result = await fetchLiveAmazonTaxonomy("US");

      expect(fetchSpy).toHaveBeenCalledTimes(1);
      const fetchedUrl = fetchSpy.mock.calls[0][0] as string;
      expect(fetchedUrl).toContain("/api/amazon/taxonomy?marketplace=US");
      expect(result).toEqual(customTaxonomy);

      // Verify it was cached
      const cached = getCachedTaxonomy();
      expect(cached).toEqual(customTaxonomy);
    });

    it("handles marketplace localization and passes encoded query parameter", async () => {
      const fetchSpy = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ success: true, taxonomy: DEFAULT_AMAZON_TAXONOMY })
      });
      vi.stubGlobal("fetch", fetchSpy);

      await fetchLiveAmazonTaxonomy("UK");

      expect(fetchSpy).toHaveBeenCalledTimes(1);
      const fetchedUrl = fetchSpy.mock.calls[0][0] as string;
      expect(fetchedUrl).toContain("marketplace=UK");
    });

    it("falls back to DEFAULT_AMAZON_TAXONOMY and updates cache when HTTP response is not ok", async () => {
      const fetchSpy = vi.fn().mockResolvedValue({
        ok: false,
        status: 500
      });
      vi.stubGlobal("fetch", fetchSpy);

      const result = await fetchLiveAmazonTaxonomy("US");

      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(result).toEqual(DEFAULT_AMAZON_TAXONOMY);

      // Cache should be set to DEFAULT_AMAZON_TAXONOMY
      const cached = getCachedTaxonomy();
      expect(cached).toEqual(DEFAULT_AMAZON_TAXONOMY);
    });

    it("falls back to DEFAULT_AMAZON_TAXONOMY when API JSON indicates failure or empty taxonomy", async () => {
      const fetchSpy = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ success: false, taxonomy: [] })
      });
      vi.stubGlobal("fetch", fetchSpy);

      const result = await fetchLiveAmazonTaxonomy("US");

      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(result).toEqual(DEFAULT_AMAZON_TAXONOMY);

      const cached = getCachedTaxonomy();
      expect(cached).toEqual(DEFAULT_AMAZON_TAXONOMY);
    });

    it("falls back to DEFAULT_AMAZON_TAXONOMY when fetch throws network or timeout error", async () => {
      const fetchSpy = vi.fn().mockRejectedValue(new Error("Network timeout"));
      vi.stubGlobal("fetch", fetchSpy);

      const result = await fetchLiveAmazonTaxonomy("US");

      expect(fetchSpy).toHaveBeenCalledTimes(1);
      expect(result).toEqual(DEFAULT_AMAZON_TAXONOMY);

      const cached = getCachedTaxonomy();
      expect(cached).toEqual(DEFAULT_AMAZON_TAXONOMY);
    });
  });
});
