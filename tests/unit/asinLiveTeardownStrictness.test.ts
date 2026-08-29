import { describe, it, expect } from "vitest";
import {
  asinReverseAuditor,
  ScrapedAmazonProduct,
  parseAmazonProductPageHtml,
  parseAmazonCriticalReviewsHtml
} from "../../src/services/asinReverseAuditor";

describe("Strict Live ASIN Teardown & Zero Mock Data Enforcement", () => {
  it("never outputs 'Flimsy Material Quality' or 'protective storage pouch' for tea or consumable ASINs", async () => {
    const teaFixture: ScrapedAmazonProduct = {
      asin: "B08TARTTEA",
      title: "Organic Tart Cherry Tea Bags 100 Count - Herbal Sleep & Joint Support Tea",
      brand: "Cherry Harvest",
      category: "Grocery & Gourmet Food",
      price: 21.99,
      rating: 4.1,
      reviewCount: 380,
      bulletPoints: ["100% Organic Tart Cherry Tea Bags", "Herbal infusions for relaxation"]
    };

    const teaReviews = [
      "The tea bags rip open easily when steeped in boiling water, leaving tea leaves everywhere.",
      "Tastes very sour and bitter with a weak aroma unless you use two bags.",
      "Pouch seal was broken on delivery and tea went stale fast."
    ];

    const result = await asinReverseAuditor(
      "B08TARTTEA",
      "Grocery & Gourmet Food",
      teaFixture,
      teaReviews
    );

    expect(result.status).toBe("SUCCESS");
    expect(result.category).toBe("Grocery & Gourmet Food");

    const jsonString = JSON.stringify(result).toLowerCase();
    expect(jsonString).not.toContain("flimsy material quality");
    expect(jsonString).not.toContain("protective storage pouch");

    // Check tea/consumable appropriate recommendations
    expect(result.recommendedBundlingOrImprovement.toLowerCase()).toMatch(/tea|pouch|foil|desiccant|bag|scoop/);
  });

  it("submitting a consumable product fixture extracts genuine title, category (Grocery & Gourmet Food), and tea-specific defect clusters", async () => {
    const teaHtml = `
      <html>
        <body>
          <span id="productTitle">Organic Tart Cherry Hibiscus Tea Bags 50 Count</span>
          <a id="bylineInfo">Brand: Herbal Life</a>
          <div id="wayfinding-breadcrumbs_feature_div">
            <ul><li><a href="#">Grocery & Gourmet Food</a></li></ul>
          </div>
          <span class="a-price"><span class="a-offscreen">$18.99</span></span>
          <span id="acrCustomerReviewText">250 ratings</span>
        </body>
      </html>
    `;

    const parsedProduct = parseAmazonProductPageHtml(teaHtml, "B07CHERRY1");
    expect(parsedProduct).not.toBeNull();
    expect(parsedProduct?.title).toBe("Organic Tart Cherry Hibiscus Tea Bags 50 Count");
    expect(parsedProduct?.category).toBe("Grocery & Gourmet Food");

    const reviewsHtml = `
      <html>
        <body>
          <span data-hook="review-body">Tea bag paper tears easily in hot mug and bitter aftertaste.</span>
          <span data-hook="review-body">Weak aroma and bag zipper doesn't seal tight.</span>
        </body>
      </html>
    `;

    const parsedReviews = parseAmazonCriticalReviewsHtml(reviewsHtml);
    expect(parsedReviews.length).toBe(2);

    const result = await asinReverseAuditor(
      "B07CHERRY1",
      "Grocery & Gourmet Food",
      parsedProduct,
      parsedReviews
    );

    expect(result.status).toBe("SUCCESS");
    expect(result.targetProduct).toBe("Organic Tart Cherry Hibiscus Tea Bags 50 Count");
    expect(result.category).toBe("Grocery & Gourmet Food");
    expect(result.weaknesses.length).toBeGreaterThan(0);
    expect(result.scrapedReviewsCount).toBe(2);
  });

  it("returns LIVE_TEARDOWN_UNAVAILABLE with an empty evidence ledger (zero synthetic mock data) on network or scraper failure", async () => {
    // Calling asinReverseAuditor with non-existent / blocked ASIN fixture (null/empty)
    const result = await asinReverseAuditor(
      "B000000000",
      "Grocery & Gourmet Food",
      null,
      []
    );

    expect(result.status).toBe("LIVE_TEARDOWN_UNAVAILABLE");
    expect(result.error).toContain("Unable to fetch live reviews for ASIN B000000000");
    expect(result.weaknesses).toEqual([]);
    expect(result.listingGaps).toEqual([]);
    expect(result.recommendedBundlingOrImprovement).toBe("");
    expect(result.unfairAdvantageAngles).toEqual([]);
    expect(result.vulnerabilityScore).toBe(0);
  });
});
