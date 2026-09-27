import { describe, it, expect } from 'vitest';
import {
  isIngestibleBlacklisted,
  classifyProductDomain,
  extractReviewSentimentClusters,
  generateReviewTeardownAnalysis,
  generateCategoryAwareAudit,
  INGESTIBLE_EXCLUSIONS,
  INGESTIBLE_BLACKLIST,
  CATEGORY_SEMANTIC_TOKENS
} from '../../src/services/reviewDefectMiningEngine';

describe('Review Defect Mining Engine', () => {
  describe('Constants and Static Exclusions', () => {
    it('exports INGESTIBLE_EXCLUSIONS and INGESTIBLE_BLACKLIST as matching collections', () => {
      expect(INGESTIBLE_EXCLUSIONS).toBeInstanceOf(Set);
      expect(Array.isArray(INGESTIBLE_BLACKLIST)).toBe(true);
      expect(INGESTIBLE_BLACKLIST.length).toBe(INGESTIBLE_EXCLUSIONS.size);
      expect(INGESTIBLE_EXCLUSIONS.has('dress')).toBe(true);
      expect(INGESTIBLE_EXCLUSIONS.has('shampoo')).toBe(true);
    });

    it('exports CATEGORY_SEMANTIC_TOKENS for all product domains', () => {
      expect(CATEGORY_SEMANTIC_TOKENS.INGESTIBLE_FOOD_POWDER).toBeDefined();
      expect(CATEGORY_SEMANTIC_TOKENS.BEAUTY_PERSONAL_CARE).toBeDefined();
      expect(CATEGORY_SEMANTIC_TOKENS.PET_SUPPLIES).toBeDefined();
      expect(CATEGORY_SEMANTIC_TOKENS.HARDWARE_DURABLE).toBeDefined();
      expect(CATEGORY_SEMANTIC_TOKENS.GENERAL_CONSUMER).toBeDefined();

      expect(CATEGORY_SEMANTIC_TOKENS.INGESTIBLE_FOOD_POWDER).toContain('clump');
      expect(CATEGORY_SEMANTIC_TOKENS.BEAUTY_PERSONAL_CARE).toContain('greasy');
      expect(CATEGORY_SEMANTIC_TOKENS.PET_SUPPLIES).toContain('vomit');
      expect(CATEGORY_SEMANTIC_TOKENS.HARDWARE_DURABLE).toContain('snapped');
      expect(CATEGORY_SEMANTIC_TOKENS.GENERAL_CONSUMER).toContain('flimsy');
    });
  });

  describe('isIngestibleBlacklisted', () => {
    it('returns false for empty, null, or whitespace phrases', () => {
      expect(isIngestibleBlacklisted('')).toBe(false);
      expect(isIngestibleBlacklisted('   ')).toBe(false);
      expect(isIngestibleBlacklisted(null as unknown as string)).toBe(false);
      expect(isIngestibleBlacklisted(undefined as unknown as string)).toBe(false);
    });

    it('returns true for phrases containing blacklisted non-ingestible terms', () => {
      expect(isIngestibleBlacklisted('summer dress for women')).toBe(true);
      expect(isIngestibleBlacklisted('acrylic nail powder kit')).toBe(true);
      expect(isIngestibleBlacklisted('deodorant stick')).toBe(true);
      expect(isIngestibleBlacklisted('kitchen cleaner spray bottle')).toBe(true);
      expect(isIngestibleBlacklisted('laundry detergent dispenser')).toBe(true);
    });

    it('returns false for clean ingestible phrases', () => {
      expect(isIngestibleBlacklisted('organic matcha green tea powder')).toBe(false);
      expect(isIngestibleBlacklisted('creatine monohydrate unflavored')).toBe(false);
      expect(isIngestibleBlacklisted('wild harvested ashwagandha extract')).toBe(false);
    });

    it('handles case insensitivity correctly', () => {
      expect(isIngestibleBlacklisted('SHAMPOO BOTTLE')).toBe(true);
      expect(isIngestibleBlacklisted('KITCHEN ORGANIZER RACK')).toBe(true);
      expect(isIngestibleBlacklisted('PURE COLLAGEN PEPTIDES')).toBe(false);
    });

    it('memoizes lookups in cache and handles cache size eviction when exceeding limits', () => {
      // First lookup populates cache
      const phrase = 'test phrase non blacklisted item';
      expect(isIngestibleBlacklisted(phrase)).toBe(false);
      // Repeated lookup uses cached value
      expect(isIngestibleBlacklisted(phrase)).toBe(false);

      // Populate over 2000 cache items to trigger cache eviction
      for (let i = 0; i < 2005; i++) {
        isIngestibleBlacklisted(`unique-test-item-key-${i}`);
      }

      // Verify normal lookup still works correctly after cache clear
      expect(isIngestibleBlacklisted('dress')).toBe(true);
      expect(isIngestibleBlacklisted('pure matcha')).toBe(false);
    });
  });

  describe('classifyProductDomain', () => {
    it('classifies INGESTIBLE_FOOD_POWDER by category or keyword', () => {
      expect(classifyProductDomain('Pure Green Tea', 'Grocery & Gourmet Food')).toBe('INGESTIBLE_FOOD_POWDER');
      expect(classifyProductDomain('Vitamin C Supplement', 'Health & Household')).toBe('INGESTIBLE_FOOD_POWDER');
      expect(classifyProductDomain('Organic Matcha Powder')).toBe('INGESTIBLE_FOOD_POWDER');
      expect(classifyProductDomain('Unflavored Collagen Peptides')).toBe('INGESTIBLE_FOOD_POWDER');
      expect(classifyProductDomain('Herbal Supplement Gummies')).toBe('INGESTIBLE_FOOD_POWDER');
      expect(classifyProductDomain('Electrolytes Beverage Powder')).toBe('INGESTIBLE_FOOD_POWDER');
    });

    it('classifies BEAUTY_PERSONAL_CARE by category or keyword', () => {
      expect(classifyProductDomain('Hydrating Face Serum', 'Beauty & Personal Care')).toBe('BEAUTY_PERSONAL_CARE');
      expect(classifyProductDomain('Moisturizing Skin Lotion')).toBe('BEAUTY_PERSONAL_CARE');
      expect(classifyProductDomain('Organic Shampoo & Conditioner')).toBe('BEAUTY_PERSONAL_CARE');
      expect(classifyProductDomain('Anti-Aging Cream')).toBe('BEAUTY_PERSONAL_CARE');
    });

    it('classifies PET_SUPPLIES by category or keyword', () => {
      expect(classifyProductDomain('Chew Toys', 'Pet Supplies')).toBe('PET_SUPPLIES');
      expect(classifyProductDomain('Freeze Dried Dog Treats')).toBe('PET_SUPPLIES');
      expect(classifyProductDomain('Interactive Cat Toy')).toBe('PET_SUPPLIES');
      expect(classifyProductDomain('Puppy Calming Bites')).toBe('PET_SUPPLIES');
    });

    it('classifies HARDWARE_DURABLE by category or keyword', () => {
      expect(classifyProductDomain('Heavy Duty Drill Bit', 'Tools & Home Improvement')).toBe('HARDWARE_DURABLE');
      expect(classifyProductDomain('Lab Precision Scale', 'Industrial & Scientific')).toBe('HARDWARE_DURABLE');
      expect(classifyProductDomain('Titanium Wall Mount Bracket')).toBe('HARDWARE_DURABLE');
      expect(classifyProductDomain('Espresso Puck Screen Portafilter Holder')).toBe('HARDWARE_DURABLE');
      expect(classifyProductDomain('CNC Machined Aluminum Hinge Clamp')).toBe('HARDWARE_DURABLE');
    });

    it('classifies GENERAL_CONSUMER for non-matching products', () => {
      expect(classifyProductDomain('Generic Decorative Bookmarks', 'Office Products')).toBe('GENERAL_CONSUMER');
      expect(classifyProductDomain('Simple Cotton Tote Bag', 'Clothing')).toBe('GENERAL_CONSUMER');
      expect(classifyProductDomain('')).toBe('GENERAL_CONSUMER');
    });

    it('handles empty inputs and default category parameter', () => {
      expect(classifyProductDomain('', '')).toBe('GENERAL_CONSUMER');
      expect(classifyProductDomain('Protein Powder')).toBe('INGESTIBLE_FOOD_POWDER');
    });
  });

  describe('extractReviewSentimentClusters', () => {
    it('returns fallback clusters from teardown analysis when review list is empty', () => {
      const clusters = extractReviewSentimentClusters([], 'Home & Kitchen', 'Generic Product');
      expect(clusters.length).toBeGreaterThan(0);
      expect(clusters[0].id).toBeDefined();
      expect(clusters[0].category).toBeDefined();
    });

    it('filters negative reviews (rating <= 2) when review objects are provided', () => {
      const reviews = [
        { rating: 1, text: 'The package arrived completely open and leaked liquid everywhere.' },
        { rating: 2, text: 'Material was cheap plastic that snapped instantly.' },
        { rating: 5, text: 'I love this product so much, it works great!' },
        { rating: 4, text: 'Good quality item, fast shipping.' }
      ];

      const clusters = extractReviewSentimentClusters(reviews, 'Tools & Home Improvement', 'Plastic Clamp');
      expect(clusters.length).toBeGreaterThan(0);

      // Verify that sample quotes come from negative reviews only
      const allQuotes = clusters.flatMap(c => c.sampleQuotes);
      expect(allQuotes.some(q => q.includes('leaked') || q.includes('snapped'))).toBe(true);
      expect(allQuotes.some(q => q.includes('love this product'))).toBe(false);
    });

    it('processes raw string reviews correctly', () => {
      const stringReviews = [
        'The box was crushed and the bottle leaked during shipping.',
        'Product tasted bitter and clumped in cold water.',
        'Sizing was wrong and smaller than advertised on photos.',
        'Caused severe stomach pain and nausea.'
      ];

      const clusters = extractReviewSentimentClusters(stringReviews, 'Grocery & Gourmet Food', 'Matcha Powder');
      expect(clusters.length).toBe(4);

      const categories = clusters.map(c => c.category);
      expect(categories).toContain('Packaging / Logistics Failures');
      expect(categories).toContain('Product Quality / Performance Failures');
      expect(categories).toContain('Expectation / Sizing Mismatches');
      expect(categories).toContain('Safety / Adverse Effects');

      // Verify percentages sum to 100%
      const totalPct = clusters.reduce((sum, c) => sum + c.frequencyPercent, 0);
      expect(totalPct).toBe(100);
    });

    it('assigns correct star impact estimates per category bucket', () => {
      const stringReviews = [
        'The package leaked all over.',
        'Quality was cheap and cracked.',
        'Much smaller than expected.',
        'Gave me bad skin rash and burning irritation.'
      ];

      const clusters = extractReviewSentimentClusters(stringReviews, 'Beauty & Personal Care', 'Face Serum');
      const safety = clusters.find(c => c.category === 'Safety / Adverse Effects');
      const quality = clusters.find(c => c.category === 'Product Quality / Performance Failures');
      const packaging = clusters.find(c => c.category === 'Packaging / Logistics Failures');
      const sizing = clusters.find(c => c.category === 'Expectation / Sizing Mismatches');

      expect(safety?.starImpactEstimate).toBe(-1.4);
      expect(quality?.starImpactEstimate).toBe(-1.2);
      expect(packaging?.starImpactEstimate).toBe(-0.8);
      expect(sizing?.starImpactEstimate).toBe(-0.6);
    });

    it('uses domain semantic tokens fallback when reviews do not match core bucket keywords', () => {
      const domainTokenReviews = [
        'Formula feels sticky on skin.',
        'Leaves a greasy film after applying.',
        'Product feels clogged.'
      ];

      const clusters = extractReviewSentimentClusters(domainTokenReviews, 'Beauty & Personal Care', 'Face Lotion');
      expect(clusters.length).toBeGreaterThan(0);
      expect(clusters[0].differentiationAngle).toContain('Pain Points');
    });

    it('falls back to generated teardown report when neither core keywords nor domain tokens match', () => {
      const unmatchableReviews = ['xyz123abc random gibberish text without any keywords'];
      const clusters = extractReviewSentimentClusters(unmatchableReviews, 'Home & Kitchen', 'Obscure Item');
      expect(clusters.length).toBeGreaterThan(0);
    });
  });

  describe('generateReviewTeardownAnalysis', () => {
    it('generates report for INGESTIBLE_FOOD_POWDER domain with powder/tin/scoop specs', () => {
      const report = generateReviewTeardownAnalysis('Organic Matcha Green Tea Powder', 'Grocery & Gourmet Food');

      expect(report.targetAsinOrKeyword).toBe('Organic Matcha Green Tea Powder');
      expect(report.totalReviewsAnalyzed).toBe(1420);
      expect(report.negativeReviewRatio).toBe(23.5);
      expect(report.overallCustomerSentimentScore).toBe(68);
      expect(report.generatedAt).toBeGreaterThan(0);

      expect(report.topComplaintClusters.length).toBe(4);
      const clusterJson = JSON.stringify(report.topComplaintClusters).toLowerCase();
      expect(clusterJson).toMatch(/clump|pouch|scoop|lab/);

      expect(report.customerWishlistFeatures.length).toBe(4);
      expect(report.criticalFixPriorities.length).toBe(3);
    });

    it('generates report for BEAUTY_PERSONAL_CARE domain', () => {
      const report = generateReviewTeardownAnalysis('Vitamin C Hydrating Serum', 'Beauty & Personal Care');
      expect(report.topComplaintClusters.length).toBe(4);
      const clusterJson = JSON.stringify(report.topComplaintClusters).toLowerCase();
      expect(clusterJson).toMatch(/greasy|pump|breakouts|bottle/);
    });

    it('generates report for PET_SUPPLIES domain', () => {
      const report = generateReviewTeardownAnalysis('Freeze Dried Salmon Dog Treats', 'Pet Supplies');
      expect(report.topComplaintClusters.length).toBe(4);
      const clusterJson = JSON.stringify(report.topComplaintClusters).toLowerCase();
      expect(clusterJson).toMatch(/chemical|vomiting|torn|size/);
    });

    it('generates report for HARDWARE_DURABLE domain with custom materials support', () => {
      const report = generateReviewTeardownAnalysis(
        'CNC Espresso Puck Screen Holder',
        'Tools & Home Improvement',
        ['316 Stainless Steel']
      );
      expect(report.topComplaintClusters.length).toBe(4);
      const clusterJson = JSON.stringify(report.topComplaintClusters);
      expect(clusterJson).toContain('316 Stainless Steel');
      expect(clusterJson).toMatch(/snapped|box|precision|deburt|burr|edge/i);
    });

    it('generates report for GENERAL_CONSUMER domain', () => {
      const report = generateReviewTeardownAnalysis('Decorative Office Desk Tray', 'Office Products');
      expect(report.topComplaintClusters.length).toBe(4);
      const clusterJson = JSON.stringify(report.topComplaintClusters).toLowerCase();
      expect(clusterJson).toMatch(/flimsy|dimensions|crushed|toxic/);
    });

    it('handles empty/whitespace inputs with fallbacks', () => {
      const report = generateReviewTeardownAnalysis('   ', '');
      expect(report.targetAsinOrKeyword).toBe('Competitor Best Seller');
      expect(report.topComplaintClusters.length).toBe(4);
    });
  });

  describe('generateCategoryAwareAudit', () => {
    it('generates category audit for INGESTIBLE_FOOD_POWDER domain', () => {
      const audit = generateCategoryAwareAudit('Matcha Green Tea Powder', 'Grocery & Gourmet Food');

      expect(audit.targetProduct).toBe('Matcha Green Tea Powder');
      expect(audit.estimatedMonthlySales).toBe(2850);
      expect(audit.vulnerabilityScore).toBe(88);
      expect(audit.weaknesses.length).toBe(3);
      expect(audit.listingGaps.length).toBe(5);
      expect(audit.targetPriceToDisrupt).toBe(28.99);
      expect(audit.estimatedBreakEvenPpc).toBe(0.85);
      expect(audit.unfairAdvantageAngles.length).toBe(4);
    });

    it('generates category audit for BEAUTY_PERSONAL_CARE domain', () => {
      const audit = generateCategoryAwareAudit('Face Hydration Cream', 'Beauty & Personal Care');

      expect(audit.estimatedMonthlySales).toBe(2100);
      expect(audit.vulnerabilityScore).toBe(82);
      expect(audit.targetPriceToDisrupt).toBe(26.99);
      expect(audit.weaknesses[0].area).toContain('Greasy Residue');
    });

    it('generates category audit for PET_SUPPLIES domain', () => {
      const audit = generateCategoryAwareAudit('Dog Treats Bag', 'Pet Supplies');

      expect(audit.estimatedMonthlySales).toBe(1950);
      expect(audit.vulnerabilityScore).toBe(85);
      expect(audit.targetPriceToDisrupt).toBe(22.99);
      expect(audit.weaknesses[0].area).toContain('Chemical Odor');
    });

    it('generates category audit for HARDWARE_DURABLE domain', () => {
      const audit = generateCategoryAwareAudit('Titanium Bracket', 'Tools & Home Improvement');

      expect(audit.estimatedMonthlySales).toBe(3400);
      expect(audit.vulnerabilityScore).toBe(84);
      expect(audit.targetPriceToDisrupt).toBe(34.99);
      expect(audit.weaknesses[0].area).toContain('Material Durability');
    });

    it('generates category audit for GENERAL_CONSUMER domain', () => {
      const audit = generateCategoryAwareAudit('Plastic Desk Tray', 'Office Products');

      expect(audit.estimatedMonthlySales).toBe(1800);
      expect(audit.vulnerabilityScore).toBe(80);
      expect(audit.targetPriceToDisrupt).toBe(24.99);
      expect(audit.weaknesses[0].area).toContain('Flimsy Material Quality');
    });

    it('handles empty/whitespace inputs with fallbacks', () => {
      const audit = generateCategoryAwareAudit('   ', '');
      expect(audit.targetProduct).toBe('Incumbent Market Leader');
      expect(audit.vulnerabilityScore).toBeGreaterThan(0);
    });
  });
});
