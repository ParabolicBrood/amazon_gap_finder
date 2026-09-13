// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { applyOptimisticWatchlistUpdate } from '../../src/services/workspaceCollaboration';
import { isDangerousPrototypeKey } from '../../src/services/security/csvSanitizer';
import { sanitizeDisplayText } from '../../src/utils/sanitizeText';

describe('Security: Workspace Import & Notes Synchronization Prototype Pollution Sanitizer', () => {
  beforeEach(() => {
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
  });

  it('rejects prototype pollution keys via isDangerousPrototypeKey', () => {
    expect(isDangerousPrototypeKey('__proto__')).toBe(true);
    expect(isDangerousPrototypeKey('constructor')).toBe(true);
    expect(isDangerousPrototypeKey('prototype')).toBe(true);
    expect(isDangerousPrototypeKey('__PROTO__')).toBe(true);
    expect(isDangerousPrototypeKey('niche-101')).toBe(false);
  });

  it('applyOptimisticWatchlistUpdate strips __proto__ and constructor keys without polluting Object.prototype', () => {
    const maliciousNotes: any = {
      'niche-1': 'Valid note content',
      '__proto__': { polluted: true },
      'constructor': { polluted: true },
      'prototype': { polluted: true }
    };

    const res = applyOptimisticWatchlistUpdate(['niche-1'], maliciousNotes);

    expect(res.success).toBe(true);
    expect(res.data.nicheNotes).toBeDefined();
    expect(res.data.nicheNotes!['niche-1']).toBe('Valid note content');

    // Verify prototype pollution keys are not own properties on nicheNotes
    expect(Object.prototype.hasOwnProperty.call(res.data.nicheNotes, '__proto__')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(res.data.nicheNotes, 'constructor')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(res.data.nicheNotes, 'prototype')).toBe(false);

    // Verify Object.prototype was NOT polluted
    expect((Object.prototype as any).polluted).toBeUndefined();
  });

  it('sanitizes XSS and script tags in notes using sanitizeDisplayText', () => {
    const rawNote = '<script>alert("XSS")</script><img src="x" onerror="alert(1)">High margin candidate!';
    const sanitized = sanitizeDisplayText(rawNote);

    expect(sanitized).not.toContain('<script>');
    expect(sanitized).not.toContain('onerror');
    expect(sanitized).toContain('High margin candidate!');
  });

  it('sanitizes entity-encoded XSS payloads in research notes without tag re-instantiation', () => {
    const encodedPayload = '&lt;script&gt;alert(1)&lt;/script&gt;Supplier research note';
    const sanitized = sanitizeDisplayText(encodedPayload);

    expect(sanitized).not.toContain('<script>');
    expect(sanitized).not.toContain('&lt;script&gt;');
    expect(sanitized).toContain('Supplier research note');
  });
});
