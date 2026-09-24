import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { safeJsonParse } from '../../src/services/security/csvSanitizer';
import { getMonitors } from '../../src/services/durableMonitoringEngine';
import { getWebhookEndpoints } from '../../src/services/webhookService';
import { getSerpCache, buildSerpCacheKey } from '../../src/services/browserStorageCache';
import { validationWorkflowEngine } from '../../src/services/validationWorkflowEngine';
import { durableStorageRepository } from '../../src/services/durableStorageRepository';
import { getWorkspaces } from '../../src/services/workspaceService';
import { getStoredWatchlistVersion, applyOptimisticWatchlistUpdate } from '../../src/services/workspaceCollaboration';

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

  it('getSerpCache strips prototype pollution from browser storage cache', async () => {
    const cacheKey = buildSerpCacheKey('US', 'aps', 'matcha tea');
    const maliciousSerpCache = JSON.stringify({
      cachedAtTimestamp: Date.now(),
      marketplace: 'US',
      categoryAlias: 'aps',
      normalizedKeyword: 'matcha tea',
      parsedListings: [],
      __proto__: { polluted: true },
      constructor: { prototype: { isAdmin: true } }
    });
    localStorage.setItem(cacheKey, maliciousSerpCache);

    const res = await getSerpCache('US', 'aps', 'matcha tea');
    expect(res.hit).toBe(true);
    expect(res.data?.normalizedKeyword).toBe('matcha tea');
    expect((Object.prototype as any).polluted).toBeUndefined();
    expect((Object.prototype as any).isAdmin).toBeUndefined();
  });

  it('validationWorkflowEngine.getAllWorkflows strips prototype pollution from localStorage', () => {
    const maliciousWorkflow = JSON.stringify({
      "wf-1": {
        id: "wf-1",
        nicheId: "niche-1",
        nicheTitle: "Test Opportunity",
        opportunityScore: 85,
        userId: "local-user",
        finalDecision: "validate",
        decisionNote: "",
        stages: {},
        blockerSummary: [],
        isGatekeeperPassed: true,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        __proto__: { polluted: true },
        constructor: { prototype: { isAdmin: true } }
      }
    });
    localStorage.setItem('amazon_gap_finder_validation_workflows_v3', maliciousWorkflow);

    const workflows = validationWorkflowEngine.getAllWorkflows();
    expect(workflows['wf-1'].nicheTitle).toBe('Test Opportunity');
    expect((Object.prototype as any).polluted).toBeUndefined();
    expect((Object.prototype as any).isAdmin).toBeUndefined();
  });

  it('durableStorageRepository loadUserData strips prototype pollution from localStorage', async () => {
    const maliciousNotes = '{"__proto__": {"polluted": true}, "niche-1": "Sanitized Note"}';
    localStorage.setItem('amazon_gap_finder_niche_notes', maliciousNotes);

    const data = await durableStorageRepository.loadUserData();
    expect(data.nicheNotes['niche-1']).toBe('Sanitized Note');
    expect((Object.prototype as any).polluted).toBeUndefined();
  });

  it('workspaceService getWorkspaces strips prototype pollution from localStorage', async () => {
    const maliciousWorkspaces = '[{"id": "ws-1", "name": "Safe Workspace", "__proto__": {"polluted": true}}]';
    localStorage.setItem('fba_gap_finder_workspaces_v1', maliciousWorkspaces);

    const list = await getWorkspaces();
    expect(list[0].name).toBe('Safe Workspace');
    expect((Object.prototype as any).polluted).toBeUndefined();
  });

  it('workspaceCollaboration getters strip prototype pollution from localStorage', () => {
    const maliciousVersion = '{"version": 5, "lastUpdated": 1000, "__proto__": {"polluted": true}}';
    localStorage.setItem('amazon_gap_finder_watchlist_version', maliciousVersion);

    const versionMeta = getStoredWatchlistVersion();
    expect(versionMeta.version).toBe(5);
    expect((Object.prototype as any).polluted).toBeUndefined();

    const maliciousSaved = '["niche-1", "niche-2"]';
    const maliciousNotes = '{"__proto__": {"polluted": true}, "niche-1": "Note 1"}';
    localStorage.setItem('amazon_gap_finder_saved_ids', maliciousSaved);
    localStorage.setItem('amazon_gap_finder_niche_notes', maliciousNotes);

    const res = applyOptimisticWatchlistUpdate(['niche-3'], undefined, 1);
    expect(res.success).toBe(true);
    expect((Object.prototype as any).polluted).toBeUndefined();
  });
});
