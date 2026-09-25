import { describe, it, expect } from 'vitest';
import React from 'react';
import { renderToString } from 'react-dom/server';
import { OnboardingGuidanceBanner } from '../../src/components/OnboardingGuidanceBanner';

describe('OnboardingGuidanceBanner Accessibility Suite', () => {
  it('renders dismiss button with aria-label="Dismiss onboarding guidance" and focus ring styling', () => {
    const html = renderToString(
      React.createElement(OnboardingGuidanceBanner, {
        onDismiss: () => {}
      })
    );

    expect(html).toContain('role="region"');
    expect(html).toContain('aria-label="Onboarding decision framework guidance"');
    expect(html).toContain('aria-label="Dismiss onboarding guidance"');
    expect(html).toContain('focus-visible:ring-indigo-500');
  });

  it('renders action buttons with explicit button type, descriptive aria-labels, and focus rings', () => {
    const html = renderToString(
      React.createElement(OnboardingGuidanceBanner, {
        onImportClick: () => {},
        onDiscoverClick: () => {}
      })
    );

    expect(html).toContain('type="button"');
    expect(html).toContain('aria-label="Import Custom Data for onboarding validation"');
    expect(html).toContain('aria-label="Explore Discovery Workspace for onboarding candidates"');
    expect(html).toContain('focus-visible:ring-indigo-400');
  });
});
