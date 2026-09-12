import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { CompetitorXRayPpcInspector } from '../../src/components/xray/CompetitorXRayPpcInspector';
import fs from 'node:fs';
import path from 'node:path';

describe('CompetitorXRayPpcInspector - Formula Transparency Modal Accessibility', () => {
  it('renders CompetitorXRayPpcInspector component cleanly', () => {
    const html = renderToString(
      React.createElement(CompetitorXRayPpcInspector, { initialKeyword: 'matcha whisk' })
    );

    expect(html).toBeDefined();
    expect(html).toContain('Target Keyword or Competitor ASIN Niche');
  });

  it('contains modal ARIA attributes, focus ring styles, and Escape key listener in source code', () => {
    const filePath = path.join(__dirname, '../../src/components/xray/CompetitorXRayPpcInspector.tsx');
    const content = fs.readFileSync(filePath, 'utf-8');

    expect(content).toContain('role="dialog"');
    expect(content).toContain('aria-modal="true"');
    expect(content).toContain('aria-labelledby="formula-modal-title"');
    expect(content).toContain('id="formula-modal-title"');
    expect(content).toContain('aria-label="Close formula transparency modal"');
    expect(content).toContain('focus-visible:ring-indigo-500');
    expect(content).toContain("e.key === 'Escape'");
  });
});
