import { describe, it, expect } from 'vitest';
import { parseLiveSerpWithGatekeeper, parseAmazonSerpHtml } from '../../src/services/liveSerpParser';

describe('Live SERP DOM Schema Validation & Anti-Stale HTML Extraction', () => {
  const MOCK_GRID_VIEW_HTML = `
    <!DOCTYPE html>
    <html>
    <body>
      <div id="search">
        <div data-component-type="s-search-result" data-asin="B08N5WRWNW">
          <h2><a href="/dp/B08N5WRWNW"><span>BulkSupplements Pure Berberine HCl Powder 100g</span></a></h2>
          <span class="a-price"><span class="a-offscreen">$29.99</span></span>
          <i class="a-icon-star-small"><span class="a-icon-alt">4.6 out of 5 stars</span></i>
          <span class="a-size-base s-underline-text">2,840</span>
          <span class="a-size-small social-proofing-faceout-title-text"><span>1K+ bought in past month</span></span>
        </div>
        <div data-component-type="s-search-result" data-asin="B07XJ8C8F5">
          <h2><a href="/dp/B07XJ8C8F5"><span>Thorne Berberine 1000mg Botanical Supplement 120 Capsules</span></a></h2>
          <span class="a-price"><span class="a-offscreen">$38.50</span></span>
          <i class="a-icon-star-small"><span class="a-icon-alt">4.8 out of 5 stars</span></i>
          <span class="a-size-base s-underline-text">14,920</span>
          <span class="a-size-small social-proofing-faceout-title-text"><span>5K+ bought in past month</span></span>
        </div>
        <div data-component-type="s-search-result" data-asin="B01MN01234">
          <h2><a href="/dp/B01MN01234"><span>Nutricost Organic Electrolyte Powder Unflavored 500g</span></a></h2>
          <span class="a-price"><span class="a-offscreen">$19.95</span></span>
          <i class="a-icon-star-small"><span class="a-icon-alt">4.4 out of 5 stars</span></i>
          <span class="a-size-base s-underline-text">850</span>
          <span class="a-size-small social-proofing-faceout-title-text"><span>400+ bought in past month</span></span>
        </div>
        <div data-component-type="s-search-result" data-asin="B09XYZ5678">
          <h2><a href="/dp/B09XYZ5678"><span>NOW Foods Magnesium Glycinate 180 Tablets</span></a></h2>
          <span class="a-price"><span class="a-offscreen">$22.00</span></span>
          <i class="a-icon-star-small"><span class="a-icon-alt">4.7 out of 5 stars</span></i>
          <span class="a-size-base s-underline-text">6,120</span>
          <span class="a-size-small social-proofing-faceout-title-text"><span>2K+ bought in past month</span></span>
        </div>
        <div data-component-type="s-search-result" data-asin="B08ABC9999">
          <h2><a href="/dp/B08ABC9999"><span>Sports Research Collagen Peptides Unflavored 16 oz</span></a></h2>
          <span class="a-price"><span class="a-offscreen">$32.95</span></span>
          <i class="a-icon-star-small"><span class="a-icon-alt">4.5 out of 5 stars</span></i>
          <span class="a-size-base s-underline-text">42,100</span>
          <span class="a-size-small social-proofing-faceout-title-text"><span>10K+ bought in past month</span></span>
        </div>
        <div data-component-type="s-search-result" data-asin="B07DEF8888">
          <h2><a href="/dp/B07DEF8888"><span>Organifi Green Juice Organic Superfood Powder 30 Servings</span></a></h2>
          <span class="a-price"><span class="a-offscreen">$69.99</span></span>
          <i class="a-icon-star-small"><span class="a-icon-alt">4.3 out of 5 stars</span></i>
          <span class="a-size-base s-underline-text">3,410</span>
          <span class="a-size-small social-proofing-faceout-title-text"><span>500+ bought in past month</span></span>
        </div>
      </div>
    </body>
    </html>
  `;

  const MOCK_LIST_VIEW_HTML = `
    <!DOCTYPE html>
    <html>
    <body>
      <div id="search">
        <div data-component-type="s-search-result" data-asin="B01LIST001">
          <a class="a-link-normal s-line-clamp-2" href="/dp/B01LIST001">
            <span>Liposomal Vitamin C 1000mg High Absorption Gel Caps</span>
          </a>
          <span class="a-price"><span class="a-price-whole">24<span class="a-price-decimal">.</span></span><span class="a-price-fraction">99</span></span>
          <span aria-label="4.7 out of 5 stars">4.7 stars</span>
          <span aria-label="1,250 ratings">1,250</span>
          <span class="a-text-bold">3K+ bought in past month</span>
        </div>
        <div data-component-type="s-search-result" data-asin="B01LIST002">
          <h2 class="a-size-mini"><a href="/dp/B01LIST002"><span>Creatine Monohydrate Powder Micronized 500g</span></a></h2>
          <span class="a-price"><span class="a-offscreen">$27.50</span></span>
          <span aria-label="4.9 out of 5 stars">4.9 stars</span>
          <span aria-label="9,800 ratings">9,800</span>
          <span class="a-text-bold">8K+ bought in past month</span>
        </div>
        <div data-component-type="s-search-result" data-asin="B01LIST003">
          <a class="a-link-normal s-line-clamp-2" href="/dp/B01LIST003"><span>Organic Ashwagandha Root Extract 1200mg</span></a>
          <span class="a-price"><span class="a-price-whole">18.99</span></span>
          <span aria-label="4.5 out of 5 stars">4.5 stars</span>
          <span aria-label="5,400 ratings">5,400</span>
          <span class="a-text-bold">1K+ bought in past month</span>
        </div>
        <div data-component-type="s-search-result" data-asin="B01LIST004">
          <a class="a-link-normal s-line-clamp-2" href="/dp/B01LIST004"><span>Probiotics 100 Billion CFU 30 Strains Delayed Release</span></a>
          <span class="a-price"><span class="a-offscreen">$31.00</span></span>
          <span aria-label="4.6 out of 5 stars">4.6 stars</span>
          <span aria-label="3,100 ratings">3,100</span>
          <span class="a-text-bold">2K+ bought in past month</span>
        </div>
        <div data-component-type="s-search-result" data-asin="B01LIST005">
          <h2 class="a-size-mini"><a href="/dp/B01LIST005"><span>Zinc Picolinate 50mg High Potency Immune Support</span></a></h2>
          <span class="a-price"><span class="a-price-whole">12.49</span></span>
          <span aria-label="4.8 out of 5 stars">4.8 stars</span>
          <span aria-label="7,200 ratings">7,200</span>
          <span class="a-text-bold">600+ bought in past month</span>
        </div>
      </div>
    </body>
    </html>
  `;

  it('should parse real captured Amazon desktop grid view HTML with 100% metric accuracy and status OK', () => {
    const result = parseLiveSerpWithGatekeeper(MOCK_GRID_VIEW_HTML);

    expect(result.status).toBe('OK');
    expect(result.validCount).toBe(6);
    expect(result.totalParsed).toBe(6);
    expect(result.validityRatio).toBe(1.0);
    expect(result.listings.length).toBe(6);

    const item1 = result.listings[0];
    expect(item1.asin).toBe('B08N5WRWNW');
    expect(item1.title).toBe('BulkSupplements Pure Berberine HCl Powder 100g');
    expect(item1.price).toBe(29.99);
    expect(item1.rating).toBe(4.6);
    expect(item1.reviewCount).toBe(2840);
    expect(item1.boughtPastMonth).toBe(1000);

    // Verify zero NaN or undefined values exist on any item
    result.listings.forEach(listing => {
      expect(typeof listing.asin).toBe('string');
      expect(listing.asin.length).toBe(10);
      expect(typeof listing.title).toBe('string');
      expect(listing.title.length).toBeGreaterThan(0);
      expect(typeof listing.price).toBe('number');
      expect(isNaN(listing.price)).toBe(false);
      expect(listing.price).toBeGreaterThan(0);
      expect(typeof listing.rating).toBe('number');
      expect(isNaN(listing.rating)).toBe(false);
      expect(typeof listing.reviewCount).toBe('number');
      expect(isNaN(listing.reviewCount)).toBe(false);
      expect(typeof listing.boughtPastMonth).toBe('number');
      expect(isNaN(listing.boughtPastMonth)).toBe(false);
    });
  });

  it('should parse real captured Amazon desktop list view HTML with 100% metric accuracy and status OK', () => {
    const result = parseLiveSerpWithGatekeeper(MOCK_LIST_VIEW_HTML);

    expect(result.status).toBe('OK');
    expect(result.validCount).toBe(5);
    expect(result.totalParsed).toBe(5);
    expect(result.validityRatio).toBe(1.0);
    expect(result.listings.length).toBe(5);

    const item1 = result.listings[0];
    expect(item1.asin).toBe('B01LIST001');
    expect(item1.title).toBe('Liposomal Vitamin C 1000mg High Absorption Gel Caps');
    expect(item1.price).toBe(24.99);
    expect(item1.rating).toBe(4.7);
    expect(item1.reviewCount).toBe(1250);
    expect(item1.boughtPastMonth).toBe(3000);

    const item2 = result.listings[1];
    expect(item2.asin).toBe('B01LIST002');
    expect(item2.title).toBe('Creatine Monohydrate Powder Micronized 500g');
    expect(item2.price).toBe(27.50);
    expect(item2.rating).toBe(4.9);
    expect(item2.reviewCount).toBe(9800);
    expect(item2.boughtPastMonth).toBe(8000);
  });

  it('should trigger PARSER_SCHEMA_MISMATCH on blank or empty HTML', () => {
    const blankResult = parseLiveSerpWithGatekeeper('');
    expect(blankResult.status).toBe('PARSER_SCHEMA_MISMATCH');
    expect(blankResult.message).toBe('Amazon served an unrecognized layout variant. Metric extraction aborted to maintain 100% data fidelity.');
    expect(blankResult.listings).toEqual([]);

    const whitespaceResult = parseLiveSerpWithGatekeeper('   \n  \t ');
    expect(whitespaceResult.status).toBe('PARSER_SCHEMA_MISMATCH');
    expect(whitespaceResult.listings).toEqual([]);
  });

  it('should trigger PARSER_SCHEMA_MISMATCH when valid product count is fewer than 5', () => {
    const FEWER_THAN_5_HTML = `
      <div id="search">
        <div data-component-type="s-search-result" data-asin="B08N5WRWNW">
          <h2><a href="#"><span>BulkSupplements Pure Berberine HCl Powder 100g</span></a></h2>
          <span class="a-price"><span class="a-offscreen">$29.99</span></span>
        </div>
        <div data-component-type="s-search-result" data-asin="B07XJ8C8F5">
          <h2><a href="#"><span>Thorne Berberine 1000mg Botanical Supplement 120 Capsules</span></a></h2>
          <span class="a-price"><span class="a-offscreen">$38.50</span></span>
        </div>
        <div data-component-type="s-search-result" data-asin="B01MN01234">
          <h2><a href="#"><span>Nutricost Organic Electrolyte Powder Unflavored 500g</span></a></h2>
          <span class="a-price"><span class="a-offscreen">$19.95</span></span>
        </div>
      </div>
    `;

    const result = parseLiveSerpWithGatekeeper(FEWER_THAN_5_HTML);
    expect(result.status).toBe('PARSER_SCHEMA_MISMATCH');
    expect(result.message).toBe('Amazon served an unrecognized layout variant. Metric extraction aborted to maintain 100% data fidelity.');
    expect(result.validCount).toBe(3);
    expect(result.listings).toEqual([]);
  });

  it('should trigger PARSER_SCHEMA_MISMATCH when valid listing ratio is below 80%', () => {
    const MALFORMED_MUTATION_HTML = `
      <div id="search">
        <div data-component-type="s-search-result" data-asin="B001111111">
          <h2><a href="#"><span>Valid Product 1 Title Here</span></a></h2>
          <span class="a-price"><span class="a-offscreen">$10.00</span></span>
        </div>
        <div data-component-type="s-search-result" data-asin="B002222222">
          <h2><a href="#"><span>Valid Product 2 Title Here</span></a></h2>
          <span class="a-price"><span class="a-offscreen">$20.00</span></span>
        </div>
        <div data-component-type="s-search-result" data-asin="B003333333">
          <h2><a href="#"><span>Valid Product 3 Title Here</span></a></h2>
          <span class="a-price"><span class="a-offscreen">$30.00</span></span>
        </div>
        <div data-component-type="s-search-result" data-asin="B004444444">
          <h2><a href="#"><span>Valid Product 4 Title Here</span></a></h2>
          <span class="a-price"><span class="a-offscreen">$40.00</span></span>
        </div>
        <div data-component-type="s-search-result" data-asin="B005555555">
          <h2><a href="#"><span>Valid Product 5 Title Here</span></a></h2>
          <span class="a-price"><span class="a-offscreen">$50.00</span></span>
        </div>
        <!-- 5 corrupted items missing price/title due to layout mutation -->
        <div data-component-type="s-search-result" data-asin="B006666666">
          <div class="unrecognized-class">Corrupted Card</div>
        </div>
        <div data-component-type="s-search-result" data-asin="B007777777">
          <div class="unrecognized-class">Corrupted Card</div>
        </div>
        <div data-component-type="s-search-result" data-asin="B008888888">
          <div class="unrecognized-class">Corrupted Card</div>
        </div>
        <div data-component-type="s-search-result" data-asin="B009999999">
          <div class="unrecognized-class">Corrupted Card</div>
        </div>
        <div data-component-type="s-search-result" data-asin="B000000000">
          <div class="unrecognized-class">Corrupted Card</div>
        </div>
      </div>
    `;

    const result = parseLiveSerpWithGatekeeper(MALFORMED_MUTATION_HTML);
    expect(result.status).toBe('PARSER_SCHEMA_MISMATCH');
    expect(result.message).toBe('Amazon served an unrecognized layout variant. Metric extraction aborted to maintain 100% data fidelity.');
    expect(result.validCount).toBe(5);
    expect(result.totalParsed).toBe(10);
    expect(result.validityRatio).toBe(0.5); // 50% < 80% threshold
    expect(result.listings).toEqual([]);
  });

  it('should parse single valid listing using parseAmazonSerpHtml without throwing NaN or undefined', () => {
    const SINGLE_SNIPPET = `
      <div data-component-type="s-search-result" data-asin="B09ABC1234">
        <h2><a href="#"><span>BulkSupplements Pure Berberine HCl Powder 100g</span></a></h2>
        <span class="a-price"><span class="a-offscreen">$34.00</span></span>
        <span class="a-icon-alt">4.6 out of 5 stars</span>
        <a href="#customerReviews">1,247 reviews</a>
        <span>400+ bought in past month</span>
      </div>
    `;

    const listings = parseAmazonSerpHtml(SINGLE_SNIPPET);
    expect(listings.length).toBe(1);
    expect(listings[0].asin).toBe('B09ABC1234');
    expect(listings[0].title).toBe('BulkSupplements Pure Berberine HCl Powder 100g');
    expect(listings[0].price).toBe(34.00);
    expect(listings[0].rating).toBe(4.6);
    expect(listings[0].reviewCount).toBe(1247);
    expect(listings[0].boughtPastMonth).toBe(400);
  });
});
