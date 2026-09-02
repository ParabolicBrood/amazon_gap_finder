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

    expect(html).toContain('aria-label="Dismiss onboarding guidance"');
    expect(html).toContain('focus-visible:ring-indigo-500');
  });
});
