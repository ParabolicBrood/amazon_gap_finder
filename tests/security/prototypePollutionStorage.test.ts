import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { safeJsonParse } from '../../src/services/security/csvSanitizer';
import { getMonitors } from '../../src/services/durableMonitoringEngine';
import { getWebhookEndpoints } from '../../src/services/webhookService';

describe('Prototype Pollution Storage Security Suite', () => {
  let mockStorage: Record<string, string> = {};

  beforeEach(() => {
    mockStorage = {};
    delete (Object.prototype as any).polluted;
    delete (Object.prototype as any).isAdmin;

    const dummyLocalStorage = {
      getItem: (key: string) => mockStorage[key] || null,
      setItem: (key: string, value: string) => { mockStorage[key] = value; },
      removeItem: (key: string) => { delete mockStorage[key]; },
      clear: () => { mockStorage = {}; }
    };

    vi.stubGlobal('localStorage', dummyLocalStorage);
  });

  afterEach(() => {
    delete (Object.prototype as any).polluted;
    delete (Object.prototype as any).isAdmin;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('safeJsonParse strips __proto__, constructor, and prototype keys', () => {
    const maliciousJson = '{"__proto__": {"polluted": true}, "constructor": {"prototype": {"isAdmin": true}}, "validKey": "safe"}';
    const result = safeJsonParse<any>(maliciousJson, {});

    expect(result.validKey).toBe('safe');
    expect((Object.prototype as any).polluted).toBeUndefined();
    expect((Object.prototype as any).isAdmin).toBeUndefined();
    expect(result.__proto__).toBe(Object.prototype); // Standard JS prototype reference, not owned property
  });

  it('durableMonitoringEngine getters strip prototype pollution from localStorage', () => {
    const maliciousMonitor = '[{"id": "mon-1", "__proto__": {"polluted": true}, "name": "Safe Monitor"}]';
    localStorage.setItem('fba_gap_finder_monitors_v1', maliciousMonitor);

    const monitors = getMonitors();
    expect(monitors[0].name).toBe('Safe Monitor');
    expect((Object.prototype as any).polluted).toBeUndefined();
  });

  it('webhookService getters strip prototype pollution from localStorage', () => {
    const maliciousWebhook = '[{"id": "wh-1", "name": "Zapier", "__proto__": {"polluted": true}}]';
    localStorage.setItem('fba_gap_finder_webhooks_v1', maliciousWebhook);

    const webhooks = getWebhookEndpoints();
    expect(webhooks[0].name).toBe('Zapier');
    expect((Object.prototype as any).polluted).toBeUndefined();
  });
});
