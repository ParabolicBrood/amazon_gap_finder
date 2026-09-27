import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { ReviewDefectMinerModal } from '../../src/components/ReviewDefectMinerModal';
import { CsvDataImporterModal } from '../../src/components/CsvDataImporterModal';
import { AIGapScannerModal } from '../../src/components/AIGapScannerModal';
import { NicheDetailModal } from '../../src/components/NicheDetailModal';
import { NicheComparisonModal } from '../../src/components/NicheComparisonModal';
import { AlibabaRfqModal } from '../../src/components/AlibabaRfqModal';
import { TeamMembersModal } from '../../src/components/TeamMembersModal';
import { ListingOptimizerModal } from '../../src/components/ListingOptimizerModal';
import { ProTipsDrawer } from '../../src/components/ProTipsDrawer';
import { AuditLogDrawer } from '../../src/components/AuditLogDrawer';

describe('Modal Accessibility Suite', () => {
  it('renders AuditLogDrawer with dialog ARIA attributes, close button aria-label, filter aria-label and focus ring styling', () => {
    const html = renderToString(
      React.createElement(AuditLogDrawer, {
        isOpen: true,
        onClose: () => {}
      })
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-labelledby="audit-log-drawer-title"');
    expect(html).toContain('aria-label="Close audit log drawer"');
    expect(html).toContain('aria-label="Filter audit log actions"');
    expect(html).toContain('focus-visible:ring-emerald-400');
  });

  it('renders ProTipsDrawer with dialog ARIA attributes, close button aria-label and focus ring styling', () => {
    const html = renderToString(
      React.createElement(ProTipsDrawer, {
        isOpen: true,
        onClose: () => {}
      })
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-labelledby="protips-drawer-title"');
    expect(html).toContain('aria-label="Close Pro-Tips drawer"');
    expect(html).toContain('focus-visible:ring-amber-500');
  });
  it('renders ListingOptimizerModal close button with aria-label="Close modal" and focus ring styling', () => {
    const html = renderToString(
      React.createElement(ListingOptimizerModal, {
        isOpen: true,
        onClose: () => {}
      })
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-labelledby="listing-optimizer-modal-title"');
    expect(html).toContain('aria-label="Close modal"');
    expect(html).toContain('focus-visible:ring-amber-400');
  });

  it('renders TeamMembersModal close button with aria-label="Close modal" and focus ring styling', () => {
    const html = renderToString(
      React.createElement(TeamMembersModal, {
        isOpen: true,
        onClose: () => {}
      })
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-label="Close modal"');
    expect(html).toContain('focus-visible:ring-indigo-500');
  });

  it('renders AlibabaRfqModal close button with aria-label="Close modal" and focus ring styling', () => {
    const html = renderToString(
      React.createElement(AlibabaRfqModal, {
        isOpen: true,
        onClose: () => {}
      })
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-label="Close modal"');
    expect(html).toContain('focus-visible:ring-blue-400');
  });
  it('renders ReviewDefectMinerModal with dialog ARIA attributes, close button aria-label, input/select labels, tab roles, and focus ring styling', () => {
    const html = renderToString(
      React.createElement(ReviewDefectMinerModal, {
        isOpen: true,
        onClose: () => {}
      })
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-labelledby="review-defect-miner-title"');
    expect(html).toContain('id="review-defect-miner-title"');
    expect(html).toContain('aria-label="Target ASIN or competitor product title"');
    expect(html).toContain('aria-label="Department category filter"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('aria-label="Close modal"');
    expect(html).toContain('focus-visible:ring-red-500');
  });

  it('renders CsvDataImporterModal close button with aria-label="Close modal" and focus ring styling', () => {
    const html = renderToString(
      React.createElement(CsvDataImporterModal, {
        isOpen: true,
        onClose: () => {}
      })
    );

    expect(html).toContain('aria-label="Close modal"');
    expect(html).toContain('focus-visible:ring-purple-500');
  });

  it('renders AIGapScannerModal with dialog ARIA attributes, close button aria-label, input label linkages, and focus ring styling', () => {
    const html = renderToString(
      React.createElement(AIGapScannerModal, {
        isOpen: true,
        onClose: () => {},
        onNichesDiscovered: () => {}
      })
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-labelledby="ai-gap-scanner-modal-title"');
    expect(html).toContain('id="ai-gap-scanner-modal-title"');
    expect(html).toContain('for="ai-scanner-query-input"');
    expect(html).toContain('id="ai-scanner-query-input"');
    expect(html).toContain('for="ai-scanner-category-select"');
    expect(html).toContain('id="ai-scanner-category-select"');
    expect(html).toContain('for="ai-scanner-price-select"');
    expect(html).toContain('id="ai-scanner-price-select"');
    expect(html).toContain('for="ai-scanner-margin-select"');
    expect(html).toContain('id="ai-scanner-margin-select"');
    expect(html).toContain('aria-label="Close modal"');
    expect(html).toContain('focus-visible:ring-amber-400');
  });

  it('renders NicheDetailModal close button with aria-label="Close modal" and focus ring styling', () => {
    const mockNiche = {
      id: 'niche-1',
      title: 'Organic Electrolyte Powder',
      summary: 'High demand low competition electrolyte powder',
      category: 'Health & Household',
      subCategory: 'Supplements',
      gapType: 'Formulation Gap',
      opportunityScore: 88,
      avgSellingPrice: 24.99,
      avgMonthlyRevenue: 15000,
      monthlySearchVolume: 12000,
      searchTrendPercentage: 25,
      brandDominancePercent: 15,
      avgReviewsTop10: 120,
      reviewFlaws: [],
      unitEconomics: {
        fbaSizeTier: 'Standard',
        packageWeightLbs: 0.8,
        cogsFOB: 3.5,
        shippingDDP: 1.2,
        estimatedPpcCostPerSale: 4.0,
        fbaFulfillmentFee: 3.8,
        netProfitMargin: 42
      },
      sourcingSpecs: {
        targetFobPrice: '$3.50',
        suggestedMoq: 500,
        leadTimeDays: 20,
        primaryMaterials: ['Stevia', 'Citric Acid'],
        supplierSearchKeywords: ['electrolyte powder OEM'],
        qualityChecklist: []
      },
      topKeywords: [],
      launchStrategy: {
        differentiationAngle: 'Zero Sugar',
        optimizedTitle: 'Organic Electrolyte Powder Zero Sugar',
        bulletPoints: [],
        initialReviewTarget: 30
      }
    };

    const html = renderToString(
      React.createElement(NicheDetailModal, {
        niche: mockNiche as any,
        onClose: () => {},
        onToggleBookmark: () => {},
        isBookmarked: false
      })
    );

    expect(html).toContain('aria-label="Close modal"');
    expect(html).toContain('focus-visible:ring-amber-400');
  });

  it('renders NicheComparisonModal with dialog ARIA attributes, close button aria-label, tab roles, and focus ring styling', () => {
    const mockNiche = {
      id: 'niche-1',
      title: 'Matcha Tea Powder',
      category: 'Grocery & Gourmet Food',
      gapType: 'Packaging Gap',
      opportunityScore: 85,
      avgSellingPrice: 19.99,
      monthlySearchVolume: 8500,
      unitEconomics: { netProfitMargin: 0.35, netProfitPerUnit: 7.0 },
      avgReviewsTop10: 200,
      competitionLevel: 'Medium',
      sourcingSpecs: { targetFobPrice: '$2.50', suggestedMoq: 1000 }
    };

    const html = renderToString(
      React.createElement(NicheComparisonModal, {
        niches: [mockNiche as any],
        onClose: () => {},
        onSelectNiche: () => {},
        onRemoveFromCompare: () => {}
      })
    );

    expect(html).toContain('role="dialog"');
    expect(html).toContain('aria-modal="true"');
    expect(html).toContain('aria-labelledby="niche-comparison-modal-title"');
    expect(html).toContain('id="niche-comparison-modal-title"');
    expect(html).toContain('aria-label="Close modal"');
    expect(html).toContain('role="tablist"');
    expect(html).toContain('role="tab"');
    expect(html).toContain('aria-selected="true"');
    expect(html).toContain('focus-visible:ring-amber-400');
  });
});
