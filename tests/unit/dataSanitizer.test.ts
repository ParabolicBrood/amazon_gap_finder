import { describe, it, expect } from 'vitest';
import {
  sanitizeText,
  sanitizeNumber,
  clampOutliers,
  normalizeCurrency,
  sanitizeIngestedRow
} from '../../src/services/dataSanitizer';

describe('Data Sanitizer Unit Suite', () => {
  describe('sanitizeText', () => {
    it('handles null, undefined, and non-string types gracefully', () => {
      expect(sanitizeText(null)).toBe('');
      expect(sanitizeText(undefined)).toBe('');
      expect(sanitizeText(12345 as any)).toBe('12345');
    });

    it('strips HTML tags and decodes HTML entities', () => {
      const dirty = '<div><b>Garlic Press</b> &amp; <span>Slicer</span></div><script>alert(1)</script>';
      expect(sanitizeText(dirty)).toBe('Garlic Press & Slicer alert(1)');
    });

    it('strips non-printable control characters and malformed UTF-8 replacement characters', () => {
      const corrupted = 'Ergonomic\x00\x07 Handle\uFFFD\x1F Tool';
      expect(sanitizeText(corrupted)).toBe('Ergonomic Handle Tool');
    });

    it('collapses multiple spaces, tabs, and newlines', () => {
      const messy = '   Heavy   Duty \n\n Stainless\tSteel   ';
      expect(sanitizeText(messy)).toBe('Heavy Duty Stainless Steel');
    });
  });

  describe('sanitizeNumber', () => {
    it('handles NaN, Infinity, -Infinity, undefined, null with fallbacks', () => {
      expect(sanitizeNumber(NaN, { fallback: 10 })).toBe(10);
      expect(sanitizeNumber(Infinity, { fallback: 0 })).toBe(0);
      expect(sanitizeNumber(-Infinity, { fallback: 0 })).toBe(0);
      expect(sanitizeNumber(undefined, { fallback: 5 })).toBe(5);
      expect(sanitizeNumber(null, { fallback: 0 })).toBe(0);
    });

    it('clamps negative numbers when allowNegative is false', () => {
      expect(sanitizeNumber(-45.5, { allowNegative: false })).toBe(0);
      expect(sanitizeNumber(-45.5, { allowNegative: true })).toBe(-45.5);
    });

    it('enforces min and max bounds', () => {
      expect(sanitizeNumber(150, { min: 0, max: 100 })).toBe(100);
      expect(sanitizeNumber(-10, { min: 0, max: 100, allowNegative: true })).toBe(0);
    });

    it('rounds decimals correctly', () => {
      expect(sanitizeNumber(12.34567, { roundDecimals: 2 })).toBe(12.35);
    });

    it('parses number strings with formatting symbols', () => {
      expect(sanitizeNumber('$1,250.99')).toBe(1250.99);
    });
  });

  describe('clampOutliers', () => {
    it('clamps CPC values', () => {
      expect(clampOutliers(-5, 'cpc')).toBe(0);
      expect(clampOutliers(2.5, 'cpc')).toBe(2.5);
      expect(clampOutliers(1500, 'cpc')).toBe(1000);
    });

    it('clamps conversion rates, net margins, and percentages to 100%', () => {
      expect(clampOutliers(145.8, 'conversionRate')).toBe(100);
      expect(clampOutliers(120, 'netMargin')).toBe(100);
      expect(clampOutliers(-10, 'percentage')).toBe(0);
    });

    it('clamps ratings between 0 and 5.0', () => {
      expect(clampOutliers(6.5, 'rating')).toBe(5.0);
      expect(clampOutliers(4.7, 'rating')).toBe(4.7);
    });
  });

  describe('normalizeCurrency', () => {
    it('normalizes financial metrics to 2 decimal places with marketplace symbol', () => {
      const res = normalizeCurrency(34.999, 'USD');
      expect(res.amount).toBe(35.00);
      expect(res.formatted).toBe('$35.00');
      expect(res.currency).toBe('USD');
    });

    it('handles zero or null price gracefully', () => {
      const res = normalizeCurrency(null, 'USD', 0);
      expect(res.amount).toBe(0);
      expect(res.formatted).toBe('$0.00');
    });
  });

  describe('sanitizeIngestedRow', () => {
    it('sanitizes mixed data structures in ingestion rows', () => {
      const rawRow = {
        title: '<b>Garlic Press</b>\uFFFD',
        price: '$24.999',
        searchVolume: '38,400',
        netMargin: 115.5,
        cpc: -1.5
      };

      const clean = sanitizeIngestedRow(rawRow);
      expect(clean.title).toBe('Garlic Press');
      expect(clean.price).toBe(25);
      expect(clean.searchVolume).toBe(38400);
      expect(clean.netMargin).toBe(100);
      expect(clean.cpc).toBe(0);
    });
  });
});
