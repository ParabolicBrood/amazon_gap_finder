import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { ReviewDefectMinerModal } from '../../src/components/ReviewDefectMinerModal';
import { CsvDataImporterModal } from '../../src/components/CsvDataImporterModal';
import { AIGapScannerModal } from '../../src/components/AIGapScannerModal';

describe('Modal Accessibility Suite', () => {
  it('renders ReviewDefectMinerModal close button with aria-label="Close modal" and focus ring styling', () => {
    const html = renderToString(
      React.createElement(ReviewDefectMinerModal, {
        isOpen: true,
        onClose: () => {}
      })
    );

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

  it('renders AIGapScannerModal close button with aria-label="Close modal" and focus ring styling', () => {
    const html = renderToString(
      React.createElement(AIGapScannerModal, {
        isOpen: true,
        onClose: () => {},
        onNichesDiscovered: () => {}
      })
    );

    expect(html).toContain('aria-label="Close modal"');
    expect(html).toContain('focus-visible:ring-amber-400');
  });
});
