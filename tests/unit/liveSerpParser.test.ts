import { describe, it, expect } from 'vitest';
import { parseBoughtPastMonth, parseAmazonSerpHtml } from '../../src/services/clientLiveScraper';

describe('Live SERP Parser', () => {
  it('should correctly parse "50+ bought in past month"', () => {
    expect(parseBoughtPastMonth('50+ bought in past month')).toBe(50);
  });

  it('should correctly parse "400+ bought in past month"', () => {
    expect(parseBoughtPastMonth('400+ bought in past month')).toBe(400);
  });

  it('should correctly parse "1K+ bought in past month"', () => {
    expect(parseBoughtPastMonth('1K+ bought in past month')).toBe(1000);
  });

  it('should correctly parse "10K+ bought in past month"', () => {
    expect(parseBoughtPastMonth('10K+ bought in past month')).toBe(10000);
  });

  it('should return 0 when social proof badge is missing or null', () => {
    expect(parseBoughtPastMonth(null)).toBe(0);
    expect(parseBoughtPastMonth('')).toBe(0);
    expect(parseBoughtPastMonth('In Stock')).toBe(0);
  });

  it('should parse HTML listings correctly in DOMParser environment', () => {
    const mockHtml = `
      <div data-asin="B09ABC1234">
        <h2><a href="#"><span>BulkSupplements Pure Berberine HCl Powder 100g</span></a></h2>
        <span class="a-price"><span class="a-offscreen">$34.00</span></span>
        <span class="a-icon-alt">4.6 out of 5 stars</span>
        <a href="#customerReviews">1,247 reviews</a>
        <span>400+ bought in past month</span>
      </div>
    `;

    const listings = parseAmazonSerpHtml(mockHtml);
    if (typeof DOMParser !== 'undefined') {
      expect(listings.length).toBe(1);
      expect(listings[0].asin).toBe('B09ABC1234');
      expect(listings[0].price).toBe(34.00);
      expect(listings[0].boughtPastMonth).toBe(400);
      expect(listings[0].rating).toBe(4.6);
      expect(listings[0].reviewCount).toBe(1247);
    } else {
      expect(Array.isArray(listings)).toBe(true);
    }
  });
});
