import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { SidebarShell } from '../../src/components/SidebarShell';

describe('SidebarShell Accessibility Suite', () => {
  it('renders sidebar toggle buttons with correct ARIA attributes and focus ring styling', () => {
    const html = renderToString(
      React.createElement(SidebarShell, {
        activeTab: 'relevancy-gap',
        setActiveTab: () => {},
        watchlistCount: 3,
        openAIGapScanner: () => {},
        searchQuery: '',
        setSearchQuery: () => {},
        marketplace: 'US',
        setMarketplace: () => {},
        children: React.createElement('div', null, 'Test View Slot')
      })
    );

    // Desktop sidebar pin toggle
    expect(html).toContain('id="sidebar-toggle-pin-btn"');
    expect(html).toContain('aria-label="Collapse sidebar"');
    expect(html).toContain('aria-expanded="true"');
    expect(html).toContain('focus-visible:ring-indigo-500');

    // Mobile sidebar hamburger button
    expect(html).toContain('id="mobile-sidebar-toggle-btn"');
    expect(html).toContain('aria-label="Open mobile menu"');
    expect(html).toContain('aria-expanded="false"');
    expect(html).toContain('aria-controls="mobile-navigation-drawer"');

    // Marketplace dropdown
    expect(html).toContain('aria-label="Select marketplace"');

    // Theme toggle button
    expect(html).toContain('id="sidebar-theme-toggle-btn"');
    expect(html).toContain('focus-visible:ring-indigo-500');
  });
});
