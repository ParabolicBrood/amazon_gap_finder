import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import {
  DEFAULT_AMAZON_TAXONOMY,
  getCachedTaxonomy,
  setCachedTaxonomy,
  fetchLiveAmazonTaxonomy,
  flattenTaxonomySubCategories,
  parseAmazonDirectoryHtml,
  AmazonDepartmentNode
} from "../../src/services/amazonTaxonomyCrawler";

describe("Amazon Category Taxonomy Crawler & Cache", () => {
  const originalFetch = global.fetch;

  function clearAllTaxonomyCache() {
    if (typeof localStorage !== "undefined") {
      localStorage.clear();
    }
    const nowSpy = vi.spyOn(Date, "now").mockReturnValue(Number.MAX_SAFE_INTEGER);
    getCachedTaxonomy();
    nowSpy.mockRestore();
  }

  beforeEach(() => {
    clearAllTaxonomyCache();
    vi.restoreAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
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
    it("returns cached taxonomy directly if present without fetching", async () => {
      const mockCustomTaxonomy: AmazonDepartmentNode[] = [
        {
          departmentId: "custom-dept",
          departmentName: "Custom Department",
          searchAlias: "custom",
          subCategories: []
        }
      ];
      setCachedTaxonomy(mockCustomTaxonomy);

      const fetchSpy = vi.fn();
      global.fetch = fetchSpy;

      const result = await fetchLiveAmazonTaxonomy("US");
      expect(result).toEqual(mockCustomTaxonomy);
      expect(fetchSpy).not.toHaveBeenCalled();
    });

    it("fetches live taxonomy from API successfully and updates cache when cache is empty", async () => {
      const fetchedTaxonomy: AmazonDepartmentNode[] = [
        {
          departmentId: "api-dept",
          departmentName: "API Department",
          searchAlias: "api",
          subCategories: []
        }
      ];

      let requestedUrl = "";
      global.fetch = vi.fn().mockImplementation(async (url: string) => {
        requestedUrl = url;
        return {
          ok: true,
          json: async () => ({
            success: true,
            taxonomy: fetchedTaxonomy
          })
        };
      });

      const result = await fetchLiveAmazonTaxonomy("US");
      expect(result).toEqual(fetchedTaxonomy);
      expect(getCachedTaxonomy()).toEqual(fetchedTaxonomy);
      expect(requestedUrl).toContain("/api/amazon/taxonomy?marketplace=US");
    });

    it("falls back to DEFAULT_AMAZON_TAXONOMY and caches it when API returns non-200 ok response", async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: false,
        status: 500
      });

      const result = await fetchLiveAmazonTaxonomy("US");
      expect(result).toEqual(DEFAULT_AMAZON_TAXONOMY);
      expect(getCachedTaxonomy()).toEqual(DEFAULT_AMAZON_TAXONOMY);
    });

    it("falls back to DEFAULT_AMAZON_TAXONOMY and caches it when network fetch throws error", async () => {
      global.fetch = vi.fn().mockRejectedValue(new Error("Network connection error"));

      const result = await fetchLiveAmazonTaxonomy("US");
      expect(result).toEqual(DEFAULT_AMAZON_TAXONOMY);
      expect(getCachedTaxonomy()).toEqual(DEFAULT_AMAZON_TAXONOMY);
    });

    it("falls back to DEFAULT_AMAZON_TAXONOMY when API response success flag is false or taxonomy is empty", async () => {
      global.fetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ success: false, taxonomy: [] })
      });

      const result = await fetchLiveAmazonTaxonomy("US");
      expect(result).toEqual(DEFAULT_AMAZON_TAXONOMY);
      expect(getCachedTaxonomy()).toEqual(DEFAULT_AMAZON_TAXONOMY);
    });

    it("formats API request URL correctly for different marketplaces (e.g. UK)", async () => {
      let requestedUrl = "";
      global.fetch = vi.fn().mockImplementation(async (url: string) => {
        requestedUrl = url;
        return {
          ok: true,
          json: async () => ({
            success: true,
            taxonomy: DEFAULT_AMAZON_TAXONOMY
          })
        };
      });

      await fetchLiveAmazonTaxonomy("UK");
      expect(requestedUrl).toContain("marketplace=UK");
    });

    it("uses relative URL when window is defined in browser environment", async () => {
      const originalWindow = global.window;
      // Simulate browser window global object
      global.window = {} as unknown as Window & typeof globalThis;

      let requestedUrl = "";
      global.fetch = vi.fn().mockImplementation(async (url: string) => {
        requestedUrl = url;
        return {
          ok: true,
          json: async () => ({
            success: true,
            taxonomy: DEFAULT_AMAZON_TAXONOMY
          })
        };
      });

      try {
        await fetchLiveAmazonTaxonomy("US");
        expect(requestedUrl).toMatch(/^\/api\/amazon\/taxonomy/);
      } finally {
        global.window = originalWindow;
      }
    });
  });
});
