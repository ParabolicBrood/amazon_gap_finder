import { describe, it, expect } from 'vitest';
import {
  isIngestibleBlacklisted,
  classifyProductDomain,
  extractReviewSentimentClusters,
  generateReviewTeardownAnalysis,
  generateCategoryAwareAudit,
  INGESTIBLE_BLACKLIST,
  INGESTIBLE_EXCLUSIONS
} from '../../src/services/reviewDefectMiningEngine';

describe('Review Defect Mining Engine', () => {
  describe('isIngestibleBlacklisted', () => {
    it('returns false for empty, null, or whitespace-only phrases', () => {
      expect(isIngestibleBlacklisted('')).toBe(false);
      expect(isIngestibleBlacklisted('   ')).toBe(false);
      // @ts-expect-error testing null input handling
      expect(isIngestibleBlacklisted(null)).toBe(false);
      // @ts-expect-error testing undefined input handling
      expect(isIngestibleBlacklisted(undefined)).toBe(false);
    });

    it('identifies non-ingestible blacklisted keywords correctly', () => {
      expect(isIngestibleBlacklisted('women summer dress')).toBe(true);
      expect(isIngestibleBlacklisted('stainless steel shaker bottle')).toBe(true);
      expect(isIngestibleBlacklisted('deodorant stick')).toBe(true);
      expect(isIngestibleBlacklisted('toilet cleaner wand')).toBe(true);
    });

    it('returns false for clean ingestible / dietary supplement phrases', () => {
      expect(isIngestibleBlacklisted('pure organic apigenin powder')).toBe(false);
      expect(isIngestibleBlacklisted('matcha green tea extract')).toBe(false);
      expect(isIngestibleBlacklisted('magnesium glycinate capsules')).toBe(false);
      expect(isIngestibleBlacklisted('creatine monohydrate micronized')).toBe(false);
    });

    it('handles case-insensitivity and leading/trailing whitespace', () => {
      expect(isIngestibleBlacklisted('  DRESS  ')).toBe(true);
      expect(isIngestibleBlacklisted('SHAMPOO')).toBe(true);
      expect(isIngestibleBlacklisted('  Apigenin Powder  ')).toBe(false);
    });

    it('leverages cache for repeat lookups', () => {
      const phrase = 'repeatable test phrase with dress';
      const firstResult = isIngestibleBlacklisted(phrase);
      const secondResult = isIngestibleBlacklisted(phrase);
      expect(firstResult).toBe(true);
      expect(secondResult).toBe(true);
    });

    it('exposes INGESTIBLE_EXCLUSIONS and INGESTIBLE_BLACKLIST constants accurately', () => {
      expect(INGESTIBLE_EXCLUSIONS.has('dress')).toBe(true);
      expect(INGESTIBLE_EXCLUSIONS.has('shampoo')).toBe(true);
      expect(INGESTIBLE_BLACKLIST).toContain('dress');
      expect(INGESTIBLE_BLACKLIST).toContain('shampoo');
    });
  });

  describe('classifyProductDomain', () => {
    it('classifies ingestible food and dietary powder products as INGESTIBLE_FOOD_POWDER', () => {
      expect(classifyProductDomain('Pure Apigenin Powder 100g', 'Health & Household')).toBe('INGESTIBLE_FOOD_POWDER');
      expect(classifyProductDomain('Organic Matcha Green Tea', 'Grocery & Gourmet Food')).toBe('INGESTIBLE_FOOD_POWDER');
      expect(classifyProductDomain('Creatine Monohydrate Unflavored', 'Supplements')).toBe('INGESTIBLE_FOOD_POWDER');
      expect(classifyProductDomain('Electrolytes Hydration Powder', 'Health')).toBe('INGESTIBLE_FOOD_POWDER');
    });

    it('classifies beauty and skincare products as BEAUTY_PERSONAL_CARE', () => {
      expect(classifyProductDomain('Hydrating Face Cream Serum', 'Beauty & Personal Care')).toBe('BEAUTY_PERSONAL_CARE');
      expect(classifyProductDomain('Organic Shampoo and Conditioner', 'Beauty')).toBe('BEAUTY_PERSONAL_CARE');
      expect(classifyProductDomain('Moisturizing Body Lotion Bar', 'Personal Care')).toBe('BEAUTY_PERSONAL_CARE');
    });

    it('classifies pet treats and animal supplies as PET_SUPPLIES', () => {
      expect(classifyProductDomain('Freeze-Dried Dog Treats', 'Pet Supplies')).toBe('PET_SUPPLIES');
      expect(classifyProductDomain('Cat Dental Chews', 'Pet Care')).toBe('PET_SUPPLIES');
      expect(classifyProductDomain('Puppy Rubber Toy Chew', 'Pet Supplies')).toBe('PET_SUPPLIES');
    });

    it('classifies tools, hardware, and durable goods as HARDWARE_DURABLE', () => {
      expect(classifyProductDomain('Precision Espresso Portafilter Tamper Dock', 'Home & Kitchen')).toBe('HARDWARE_DURABLE');
      expect(classifyProductDomain('Heavy-Duty CNC Aluminum Bracket', 'Tools & Home Improvement')).toBe('HARDWARE_DURABLE');
      expect(classifyProductDomain('Titanium Alloy Socket Wrench Set', 'Industrial & Scientific')).toBe('HARDWARE_DURABLE');
    });

    it('falls back to GENERAL_CONSUMER for unclassified general items', () => {
      expect(classifyProductDomain('Generic Desk Organizer Box', 'Office Products')).toBe('GENERAL_CONSUMER');
      expect(classifyProductDomain('Simple Paper Notebook', 'Stationery')).toBe('GENERAL_CONSUMER');
    });
  });

  describe('extractReviewSentimentClusters', () => {
    it('returns default teardown clusters when review list is empty', () => {
      const clusters = extractReviewSentimentClusters([], 'Home & Kitchen', 'Generic Kitchen Scale');
      expect(clusters).toBeDefined();
      expect(clusters.length).toBeGreaterThan(0);
      expect(clusters[0].id).toBeDefined();
    });

    it('filters for negative reviews (ratings 1 and 2) when ReviewTextSnippet objects are provided', () => {
      const reviews = [
        { rating: 5, text: 'Amazing product! Love it so much!' },
        { rating: 4, text: 'Pretty good quality, works as expected.' },
        { rating: 1, text: 'Terrible! The pouch zipper unsealed and leaked powder everywhere.' },
        { rating: 2, text: 'Clumped into a bitter ball and failed to dissolve in cold water.' }
      ];

      const clusters = extractReviewSentimentClusters(reviews, 'Grocery & Gourmet Food', 'Organic Matcha Powder');
      expect(clusters.length).toBeGreaterThan(0);
      expect(clusters.some(c => c.category === 'Packaging / Logistics Failures')).toBe(true);
      expect(clusters.some(c => c.category === 'Product Quality / Performance Failures')).toBe(true);
    });

    it('clusters raw string review arrays accurately', () => {
      const rawReviews = [
        'Item arrived damaged, bottle leaked liquid all over shipping box.',
        'Smaller and tiny compared to picture, wrong size dimensions.',
        'Smells like toxic chemical and gave me skin burn rash reaction.'
      ];

      const clusters = extractReviewSentimentClusters(rawReviews, 'Beauty', 'Facial Serum');
      expect(clusters.length).toBeGreaterThan(0);

      const categories = clusters.map(c => c.category);
      expect(categories).toContain('Packaging / Logistics Failures');
      expect(categories).toContain('Expectation / Sizing Mismatches');
      expect(categories).toContain('Safety / Adverse Effects');
    });

    it('calculates total cluster frequency percentages adding up to 100%', () => {
      const reviews = [
        'The seal was broken and pouch leaked powder everywhere.',
        'Clumping and bitter aftertaste when dissolved in water.',
        'Much smaller size than advertised in the picture.',
        'Caused severe stomach pain and sick feeling.'
      ];

      const clusters = extractReviewSentimentClusters(reviews, 'Health & Household', 'Botanical Powder');
      const totalPct = clusters.reduce((sum, c) => sum + c.frequencyPercent, 0);
      expect(totalPct).toBe(100);
    });

    it('uses domain semantic tokens fallback when reviews do not match core bucket keywords', () => {
      const reviews = [
        'This product had a weird aftertaste and caused bloating.',
        'Felt stale and left a chalky sensation.'
      ];

      const clusters = extractReviewSentimentClusters(reviews, 'Grocery', 'Herbal Powder');
      expect(clusters.length).toBeGreaterThan(0);
      expect(clusters[0].rootCauseEngineeringAnalysis).toBeDefined();
    });
  });

  describe('generateReviewTeardownAnalysis', () => {
    it('generates a comprehensive teardown report for INGESTIBLE_FOOD_POWDER', () => {
      const report = generateReviewTeardownAnalysis('Pure Apigenin Powder', 'Health & Household');
      expect(report.targetAsinOrKeyword).toBe('Pure Apigenin Powder');
      expect(report.totalReviewsAnalyzed).toBeGreaterThan(0);
      expect(report.negativeReviewRatio).toBeGreaterThan(0);
      expect(report.topComplaintClusters.length).toBe(4);
      expect(report.customerWishlistFeatures.length).toBeGreaterThan(0);
      expect(report.criticalFixPriorities.length).toBeGreaterThan(0);

      const categories = report.topComplaintClusters.map(c => c.category);
      expect(categories).toContain('Product Quality / Performance Failures');
      expect(categories).toContain('Packaging / Logistics Failures');
    });

    it('generates a comprehensive teardown report for BEAUTY_PERSONAL_CARE', () => {
      const report = generateReviewTeardownAnalysis('Hydrating Facial Serum', 'Beauty & Personal Care');
      expect(report.targetAsinOrKeyword).toBe('Hydrating Facial Serum');
      expect(report.topComplaintClusters.length).toBe(4);
      expect(report.criticalFixPriorities[0].title).toContain('Airless Vacuum Pump');
    });

    it('generates a comprehensive teardown report for PET_SUPPLIES', () => {
      const report = generateReviewTeardownAnalysis('Freeze-Dried Chicken Dog Treats', 'Pet Supplies');
      expect(report.targetAsinOrKeyword).toBe('Freeze-Dried Chicken Dog Treats');
      expect(report.topComplaintClusters.length).toBe(4);
      expect(report.criticalFixPriorities[0].title).toContain('Freeze-Dried Single Ingredient');
    });

    it('generates a comprehensive teardown report for HARDWARE_DURABLE with custom materials', () => {
      const report = generateReviewTeardownAnalysis(
        'Espresso Portafilter Tamper Station',
        'Home & Kitchen',
        ['304 Stainless Steel', 'Solid Walnut']
      );
      expect(report.targetAsinOrKeyword).toBe('Espresso Portafilter Tamper Station');
      expect(report.topComplaintClusters.length).toBe(4);
      expect(report.topComplaintClusters[0].manufacturingSolutionSpec).toContain('304 Stainless Steel');
    });

    it('generates a comprehensive teardown report for GENERAL_CONSUMER fallback domain', () => {
      const report = generateReviewTeardownAnalysis('Generic Desk Accessory', 'Office Supplies');
      expect(report.targetAsinOrKeyword).toBe('Generic Desk Accessory');
      expect(report.topComplaintClusters.length).toBe(4);
      expect(report.criticalFixPriorities.length).toBeGreaterThan(0);
    });

    it('handles empty product title by using default target name', () => {
      const report = generateReviewTeardownAnalysis('', 'Home & Kitchen');
      expect(report.targetAsinOrKeyword).toBe('Competitor Best Seller');
    });
  });

  describe('generateCategoryAwareAudit', () => {
    it('generates a category aware competitor audit for INGESTIBLE_FOOD_POWDER', () => {
      const audit = generateCategoryAwareAudit('Pure Berberine Powder', 'Health & Household');
      expect(audit.targetProduct).toBe('Pure Berberine Powder');
      expect(audit.vulnerabilityScore).toBe(88);
      expect(audit.weaknesses.length).toBe(3);
      expect(audit.listingGaps.length).toBeGreaterThan(0);
      expect(audit.targetPriceToDisrupt).toBe(28.99);
      expect(audit.unfairAdvantageAngles.length).toBeGreaterThan(0);
    });

    it('generates a category aware competitor audit for BEAUTY_PERSONAL_CARE', () => {
      const audit = generateCategoryAwareAudit('Retinol Night Cream', 'Beauty & Personal Care');
      expect(audit.targetProduct).toBe('Retinol Night Cream');
      expect(audit.vulnerabilityScore).toBe(82);
      expect(audit.weaknesses.length).toBe(2);
      expect(audit.targetPriceToDisrupt).toBe(26.99);
    });

    it('generates a category aware competitor audit for PET_SUPPLIES', () => {
      const audit = generateCategoryAwareAudit('Organic Catnip Chews', 'Pet Supplies');
      expect(audit.targetProduct).toBe('Organic Catnip Chews');
      expect(audit.vulnerabilityScore).toBe(85);
      expect(audit.weaknesses.length).toBe(1);
      expect(audit.targetPriceToDisrupt).toBe(22.99);
    });

    it('generates a category aware competitor audit for HARDWARE_DURABLE', () => {
      const audit = generateCategoryAwareAudit('CNC Anodized Wall Mount Bracket', 'Tools & Home Improvement');
      expect(audit.targetProduct).toBe('CNC Anodized Wall Mount Bracket');
      expect(audit.vulnerabilityScore).toBe(84);
      expect(audit.weaknesses.length).toBe(3);
      expect(audit.targetPriceToDisrupt).toBe(34.99);
    });

    it('generates a category aware competitor audit for GENERAL_CONSUMER fallback', () => {
      const audit = generateCategoryAwareAudit('Generic Plastic Tray', 'General');
      expect(audit.targetProduct).toBe('Generic Plastic Tray');
      expect(audit.vulnerabilityScore).toBe(80);
      expect(audit.weaknesses.length).toBe(1);
      expect(audit.targetPriceToDisrupt).toBe(24.99);
    });

    it('handles empty input string with default fallback title', () => {
      const audit = generateCategoryAwareAudit('', 'General');
      expect(audit.targetProduct).toBe('Incumbent Market Leader');
    });
  });
});
