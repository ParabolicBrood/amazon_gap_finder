import { describe, it, expect } from 'vitest';
import { sanitizeEvidenceLink } from '../../src/utils/urlSanitizer';

describe('Opportunity Validation Link Security', () => {
  it('allows valid HTTP and HTTPS evidence links', () => {
    expect(sanitizeEvidenceLink('https://uspto.gov/trademark')).toBe('https://uspto.gov/trademark');
    expect(sanitizeEvidenceLink('http://example.com/quote.pdf')).toBe('http://example.com/quote.pdf');
    expect(sanitizeEvidenceLink('  https://alibaba.com/item/123  ')).toBe('https://alibaba.com/item/123');
    expect(sanitizeEvidenceLink('uspto.gov/patent')).toBe('https://uspto.gov/patent');
  });

  it('blocks dangerous or restricted URI schemes', () => {
    expect(sanitizeEvidenceLink('javascript:alert(1)')).toBeNull();
    expect(sanitizeEvidenceLink('JavaScript:alert(document.cookie)')).toBeNull();
    expect(sanitizeEvidenceLink('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(sanitizeEvidenceLink('vbscript:msgbox(1)')).toBeNull();
    expect(sanitizeEvidenceLink('file:///etc/passwd')).toBeNull();
    expect(sanitizeEvidenceLink('blob:https://example.com/123')).toBeNull();
  });

  it('handles empty or malformed inputs gracefully', () => {
    expect(sanitizeEvidenceLink('')).toBeNull();
    expect(sanitizeEvidenceLink('   ')).toBeNull();
    expect(sanitizeEvidenceLink('http://')).toBeNull();
  });
});
