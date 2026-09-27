import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import {
  DEFAULT_INTEGRATIONS_CONFIG,
  getAppIntegrationsConfig,
  saveAppIntegrationsConfig
} from '../../src/services/webhookService';

const localStorageMock = (() => {
  let store: Record<string, string> = {};
  return {
    getItem: (key: string) => store[key] || null,
    setItem: (key: string, value: string) => { store[key] = value.toString(); },
    clear: () => { store = {}; },
    removeItem: (key: string) => { delete store[key]; }
  };
})();

Object.defineProperty(global, 'localStorage', {
  value: localStorageMock,
  writable: true
});

describe('Settings Integration Config & SP-API Client ID', () => {
  const STORAGE_KEY_CONFIG = 'fba_gap_finder_integrations_config_v1';

  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    localStorage.clear();
  });

  it('should have default integration config values', () => {
    expect(DEFAULT_INTEGRATIONS_CONFIG).toBeDefined();
    expect(typeof DEFAULT_INTEGRATIONS_CONFIG.spApiLwaClientId).toBe('string');
    expect(typeof DEFAULT_INTEGRATIONS_CONFIG.spApiConnected).toBe('boolean');
  });

  it('should retrieve app integrations config and handle saving custom SP-API LWA Client ID', () => {
    const initialConfig = getAppIntegrationsConfig();
    expect(initialConfig).toBeDefined();

    const updatedConfig = {
      ...initialConfig,
      spApiLwaClientId: 'amzn1.application-oa2-client.test1234567890',
      spApiConnected: true
    };

    saveAppIntegrationsConfig(updatedConfig);

    const loadedConfig = getAppIntegrationsConfig();
    expect(loadedConfig.spApiLwaClientId).toBe('amzn1.application-oa2-client.test1234567890');
    expect(loadedConfig.spApiConnected).toBe(true);
  });

  it('should fall back gracefully to default config when localStorage contains empty or partial object', () => {
    localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify({ defaultMarketplace: 'US' }));

    const loaded = getAppIntegrationsConfig();
    expect(loaded.defaultMarketplace).toBe('US');
    expect(loaded.spApiLwaClientId).toBe(DEFAULT_INTEGRATIONS_CONFIG.spApiLwaClientId);
  });
});
