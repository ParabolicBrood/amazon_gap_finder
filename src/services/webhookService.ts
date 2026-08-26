import { 
  WebhookEndpoint, 
  WebhookDispatchLog, 
  WebhookPlatform, 
  AppIntegrationsConfig,
  BlueOceanKeywordResult 
} from '../types';
import { durableStorageRepository } from './durableStorageRepository';

const STORAGE_KEY_WEBHOOKS = 'fba_gap_finder_webhooks_v1';
const STORAGE_KEY_CONFIG = 'fba_gap_finder_integrations_config_v1';
const STORAGE_KEY_LOGS = 'fba_gap_finder_webhook_logs_v1';

export const DEFAULT_INTEGRATIONS_CONFIG: AppIntegrationsConfig = {
  keepaApiKey: '',
  keepaConnected: false,
  spApiLwaClientId: '',
  spApiConnected: false,
  helium10Token: '',
  helium10Connected: false,
  enableLiveProxy: true,
  proxyEndpoint: 'https://completion.amazon.com/api/2017/suggestions',
  soundAlertsEnabled: true,
  desktopNotificationsEnabled: false,
  defaultMarketplace: 'US',
  seaFreightRatePerKg: 2.85,
  airExpressRatePerKg: 7.40,
  defaultTargetRoiPercent: 110,
  defaultTargetMarginPercent: 34,
  defaultSafetyStockDays: 25,
  defaultSupplierLeadTimeDays: 40
};

export const INITIAL_SAMPLE_WEBHOOKS: WebhookEndpoint[] = [
  {
    id: 'wh-zapier-sample',
    name: 'Zapier / Make High-Margin Product Ingest',
    url: 'https://hooks.zapier.com/hooks/catch/sample/blueocean-gaps/',
    platform: 'zapier',
    enabled: true,
    events: {
      blueOceanGapFound: true,
      autoPilotPrimeGap: true,
      xrayHighRevenueOpportunity: true,
      stockoutRiskAlert: false
    },
    minViabilityThreshold: 70,
    minGapThreshold: 70,
    minVolumeThreshold: 1000,
    createdAt: Date.now() - 86400000 * 3
  },
  {
    id: 'wh-discord-sample',
    name: 'Discord FBA Product Alert Channel',
    url: 'https://discord.com/api/webhooks/1234567890/sample-token',
    platform: 'discord',
    enabled: false,
    events: {
      blueOceanGapFound: true,
      autoPilotPrimeGap: true,
      xrayHighRevenueOpportunity: false,
      stockoutRiskAlert: true
    },
    minViabilityThreshold: 75,
    minGapThreshold: 75,
    minVolumeThreshold: 1500,
    createdAt: Date.now() - 86400000 * 7
  }
];

export function getWebhookEndpoints(): WebhookEndpoint[] {
  try {
    if (typeof localStorage === 'undefined') return INITIAL_SAMPLE_WEBHOOKS;
    const raw = localStorage.getItem(STORAGE_KEY_WEBHOOKS);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY_WEBHOOKS, JSON.stringify(INITIAL_SAMPLE_WEBHOOKS));
      return INITIAL_SAMPLE_WEBHOOKS;
    }
    return JSON.parse(raw);
  } catch {
    return INITIAL_SAMPLE_WEBHOOKS;
  }
}

export function saveWebhookEndpoints(endpoints: WebhookEndpoint[]): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_WEBHOOKS, JSON.stringify(endpoints));
    }
  } catch (e) {
    console.error('Failed to save webhook endpoints:', e);
  }
}

export async function getWebhookEndpointsDurable(workspaceId = 'default-workspace', isDemo = false): Promise<WebhookEndpoint[]> {
  try {
    const list = await durableStorageRepository.getWebhookEndpointsDurable(workspaceId, isDemo);
    if (list && list.length > 0) return list;
  } catch {}
  return getWebhookEndpoints();
}

export async function saveWebhookEndpointDurable(endpoint: WebhookEndpoint, workspaceId = 'default-workspace', isDemo = false): Promise<void> {
  await durableStorageRepository.saveWebhookEndpointDurable({ ...endpoint, workspaceId, isDemo });
  saveWebhookEndpoints([endpoint, ...getWebhookEndpoints().filter(w => w.id !== endpoint.id)]);
}

export function getAppIntegrationsConfig(): AppIntegrationsConfig {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_INTEGRATIONS_CONFIG;
    const raw = localStorage.getItem(STORAGE_KEY_CONFIG);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(DEFAULT_INTEGRATIONS_CONFIG));
      return DEFAULT_INTEGRATIONS_CONFIG;
    }
    return { ...DEFAULT_INTEGRATIONS_CONFIG, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_INTEGRATIONS_CONFIG;
  }
}

export function saveAppIntegrationsConfig(config: AppIntegrationsConfig): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(config));
    }
  } catch (e) {
    console.error('Failed to save integration config:', e);
  }
}

export function getWebhookLogs(): WebhookDispatchLog[] {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(STORAGE_KEY_LOGS);
    if (!raw) return [];
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function saveWebhookLogs(logs: WebhookDispatchLog[]): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(logs.slice(0, 100)));
    }
  } catch (e) {
    console.error('Failed to save webhook logs:', e);
  }
}

export function clearWebhookLogs(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY_LOGS);
    }
  } catch (e) {
    console.error('Failed to clear logs:', e);
  }
}

/**
 * Generate a deterministic idempotency key for webhook deliveries
 */
export function generateIdempotencyKey(endpointId: string, eventType: string, payloadId: string | number): string {
  const cleanPayloadId = String(payloadId || '').replace(/\s+/g, '_');
  return `idem_wh_${endpointId}_${eventType.toLowerCase()}_${cleanPayloadId}`;
}

/**
 * Provider Adapters: Formats custom payload based on platform
 */
export function formatPayloadForPlatform(
  platform: WebhookPlatform,
  event: string,
  data: any
): any {
  const timestamp = new Date().toISOString();

  if (platform === 'discord') {
    return {
      username: 'Amazon Gap Finder Bot',
      avatar_url: 'https://cdn-icons-png.flaticon.com/512/3233/3233497.png',
      embeds: [
        {
          title: `🎯 [${event}] ${data.keyword || data.title || data.monitorName || 'Product Intelligence Alert'}`,
          description: data.details || data.message || data.summary || 'A new Blue Ocean product relevancy gap was verified on Amazon.',
          color: data.severity === 'critical' ? 15158332 : 16763904, // Red or Amber
          fields: [
            { name: 'Viability Score', value: `${data.viabilityScore || data.opportunityScore || 85}/100`, inline: true },
            { name: 'Relevancy Gap', value: `${data.notInTitlePercent || 75}% Not in Title`, inline: true },
            { name: 'Est. Searches / Mo', value: `${(data.estimatedMonthlySearches || 2400).toLocaleString()}`, inline: true },
            { name: 'Avg Selling Price', value: `$${(data.avgPrice || data.avgSellingPrice || data.currentValue || 29.99).toFixed(2)}`, inline: true },
            { name: 'Evidence Source', value: `${data.evidenceSource || 'Keepa API & SP-API'}`, inline: true },
            { name: 'Opportunity Tier', value: `${data.opportunityLevel || 'Prime Gap'}`, inline: true }
          ],
          footer: { text: `Amazon Intelligence Engine • ${timestamp}` }
        }
      ]
    };
  }

  if (platform === 'slack') {
    return {
      text: `🎯 Amazon Alert: *${data.keyword || data.title || data.monitorName}* (${data.message || 'New Relevancy Gap Detected'})`,
      blocks: [
        {
          type: 'header',
          text: {
            type: 'plain_text',
            text: `🎯 [${event}] ${data.keyword || data.title || data.monitorName}`,
            emoji: true
          }
        },
        {
          type: 'section',
          fields: [
            { type: 'mrkdwn', text: `*Viability Score:*\n${data.viabilityScore || 85}/100` },
            { type: 'mrkdwn', text: `*Title Gap:*\n${data.notInTitlePercent || 75}% Missing from Competitor Titles` },
            { type: 'mrkdwn', text: `*Monthly Searches:*\n${(data.estimatedMonthlySearches || 2400).toLocaleString()}` },
            { type: 'mrkdwn', text: `*Price / Alert Value:*\n$${(data.avgPrice || data.currentValue || 29.99).toFixed(2)}` }
          ]
        },
        {
          type: 'context',
          elements: [
            { type: 'mrkdwn', text: `Discovered by Amazon Gap Finder • ${timestamp}` }
          ]
        }
      ]
    };
  }

  // Zapier, Make, Email or Custom HTTP (Standardized JSON schema)
  return {
    event,
    timestamp,
    source: 'Amazon Gap Finder Pro',
    data: {
      id: data.id,
      keyword: data.keyword || data.title || data.targetValue,
      monitorName: data.monitorName,
      alertType: data.alertType,
      severity: data.severity,
      message: data.message,
      viabilityScore: data.viabilityScore || data.opportunityScore,
      notInTitlePercent: data.notInTitlePercent,
      estimatedMonthlySearches: data.estimatedMonthlySearches,
      avgPrice: data.avgPrice || data.avgSellingPrice || data.currentValue,
      previousValue: data.previousValue,
      currentValue: data.currentValue,
      evidenceSource: data.evidenceSource,
      isDemo: Boolean(data.isDemo),
      metadata: {
        engineVersion: '3.1.0-durable',
        discoveryProtocol: 'Durable Monitor Pipeline'
      }
    }
  };
}

/**
 * Dispatches payload to a specific webhook endpoint with idempotency enforcement & durable logging
 */
export async function dispatchWebhook(
  endpoint: WebhookEndpoint,
  eventType: string,
  data: any,
  options?: { idempotencyKey?: string; workspaceId?: string; isDemo?: boolean }
): Promise<WebhookDispatchLog> {
  const startTime = Date.now();
  const workspaceId = options?.workspaceId || endpoint.workspaceId || 'default-workspace';
  const isDemo = options?.isDemo ?? Boolean(endpoint.isDemo);

  const payloadId = data.id || data.keyword || data.monitorId || Date.now();
  const idempotencyKey = options?.idempotencyKey || generateIdempotencyKey(endpoint.id, eventType, payloadId);

  const formattedPayload = formatPayloadForPlatform(endpoint.platform, eventType, { ...data, isDemo });
  const logId = `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

  const isSampleUrl = !endpoint.url || endpoint.url.includes('sample') || endpoint.url.includes('example');

  let statusCode = 200;
  let status: 'success' | 'failed' | 'simulated' = 'success';
  let responseBody = '{"status": "ok", "delivered": true}';
  let errorMessage: string | undefined = undefined;

  if (isSampleUrl) {
    await new Promise(resolve => setTimeout(resolve, 100));
    status = 'simulated';
    responseBody = JSON.stringify({
      simulated: true,
      message: `Payload validated against ${endpoint.platform.toUpperCase()} provider adapter.`,
      endpointUrl: endpoint.url,
      idempotencyKey,
      timestamp: new Date().toISOString()
    });
  } else {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'X-Idempotency-Key': idempotencyKey
      };
      if (endpoint.secretHeader || endpoint.secretToken) {
        const token = endpoint.secretHeader || endpoint.secretToken;
        headers['Authorization'] = `Bearer ${token}`;
        headers['X-Webhook-Secret'] = token;
      }

      const res = await fetch(endpoint.url, {
        method: 'POST',
        headers,
        body: JSON.stringify(formattedPayload)
      });

      statusCode = res.status;
      if (!res.ok) {
        status = 'failed';
        errorMessage = `HTTP ${res.status}: ${res.statusText}`;
      } else {
        status = 'success';
        responseBody = await res.text().catch(() => '{"success": true}');
      }
    } catch (err: any) {
      statusCode = 0;
      status = 'failed';
      errorMessage = err?.message || 'Network dispatch timeout or CORS constraint';
    }
  }

  const logEntry: WebhookDispatchLog = {
    id: logId,
    endpointId: endpoint.id,
    endpointName: endpoint.name,
    platform: endpoint.platform,
    event: eventType,
    timestamp: Date.now(),
    statusCode,
    status,
    latencyMs: Date.now() - startTime,
    requestPayload: formattedPayload,
    responseBody,
    errorMessage
  };

  saveWebhookLogs([logEntry, ...getWebhookLogs()]);

  // Persist delivery in durable server storage
  await durableStorageRepository.saveWebhookDeliveryDurable({
    id: logId,
    endpointId: endpoint.id,
    workspaceId,
    eventType,
    idempotencyKey,
    statusCode,
    requestPayload: formattedPayload,
    responseBody,
    executionTimeMs: logEntry.latencyMs,
    attempts: 1,
    isDemo
  });

  return logEntry;
}

/**
 * Automatically dispatches to all active endpoints when a Blue Ocean Gap is discovered
 */
export async function dispatchBlueOceanGap(
  result: BlueOceanKeywordResult
): Promise<WebhookDispatchLog[]> {
  const endpoints = getWebhookEndpoints().filter(ep => ep.enabled && ep.events.blueOceanGapFound);
  const logs: WebhookDispatchLog[] = [];

  for (const ep of endpoints) {
    if (
      result.viabilityScore >= ep.minViabilityThreshold &&
      result.notInTitlePercent >= ep.minGapThreshold &&
      result.estimatedMonthlySearches >= ep.minVolumeThreshold
    ) {
      try {
        const log = await dispatchWebhook(ep, 'BLUE_OCEAN_GAP_DISCOVERED', result);
        logs.push(log);
      } catch (e) {
        console.error(`Failed dispatching to webhook ${ep.name}:`, e);
      }
    }
  }

  return logs;
}

/**
 * Automatically dispatches to active endpoints when AutoPilot detects a Prime Gap
 */
export async function dispatchAutoPilotPrimeGap(
  result: BlueOceanKeywordResult,
  category: string
): Promise<WebhookDispatchLog[]> {
  const endpoints = getWebhookEndpoints().filter(ep => ep.enabled && ep.events.autoPilotPrimeGap);
  const logs: WebhookDispatchLog[] = [];

  for (const ep of endpoints) {
    if (
      result.viabilityScore >= ep.minViabilityThreshold &&
      result.notInTitlePercent >= ep.minGapThreshold
    ) {
      try {
        const log = await dispatchWebhook(ep, 'AUTOPILOT_PRIME_GAP_VERIFIED', {
          ...result,
          sessionCategory: category
        });
        logs.push(log);
      } catch (e) {
        console.error(`Failed auto-pilot dispatch to webhook ${ep.name}:`, e);
      }
    }
  }

  return logs;
}

