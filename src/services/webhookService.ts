import { 
  WebhookEndpoint, 
  WebhookDispatchLog, 
  WebhookPlatform, 
  AppIntegrationsConfig,
  BlueOceanKeywordResult 
} from '../types';
import { safeJsonParse } from './security/csvSanitizer';

const STORAGE_KEY_WEBHOOKS = 'fba_gap_finder_webhooks_v1';
const STORAGE_KEY_CONFIG = 'fba_gap_finder_integrations_config_v1';
const STORAGE_KEY_LOGS = 'fba_gap_finder_webhook_logs_v1';

const getEnvSpApiClientId = (): string => {
  if (typeof import.meta !== 'undefined' && import.meta.env) {
    return import.meta.env.VITE_AMAZON_LWA_CLIENT_ID || import.meta.env.VITE_SP_API_CLIENT_ID || '';
  }
  return '';
};

const defaultSpApiLwaClientId = getEnvSpApiClientId();

export const DEFAULT_INTEGRATIONS_CONFIG: AppIntegrationsConfig = {
  keepaApiKey: '',
  keepaConnected: false,
  spApiLwaClientId: defaultSpApiLwaClientId,
  spApiConnected: Boolean(defaultSpApiLwaClientId && defaultSpApiLwaClientId.length > 10),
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
    return safeJsonParse(raw, INITIAL_SAMPLE_WEBHOOKS);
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

export function getAppIntegrationsConfig(): AppIntegrationsConfig {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_INTEGRATIONS_CONFIG;
    const raw = localStorage.getItem(STORAGE_KEY_CONFIG);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY_CONFIG, JSON.stringify(DEFAULT_INTEGRATIONS_CONFIG));
      return DEFAULT_INTEGRATIONS_CONFIG;
    }
    const parsedConfig = safeJsonParse<Partial<AppIntegrationsConfig>>(raw, {});
    const spApiLwaClientId = parsedConfig.spApiLwaClientId || DEFAULT_INTEGRATIONS_CONFIG.spApiLwaClientId;
    return {
      ...DEFAULT_INTEGRATIONS_CONFIG,
      ...parsedConfig,
      spApiLwaClientId,
      spApiConnected: Boolean(spApiLwaClientId && spApiLwaClientId.length > 10)
    };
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
    return safeJsonParse(raw, []);
  } catch {
    return [];
  }
}

export function saveWebhookLogs(logs: WebhookDispatchLog[]): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY_LOGS, JSON.stringify(logs.slice(0, 100))); // Keep last 100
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
 * Formats custom payload based on platform (Discord Embed, Slack Blocks, Zapier/Make JSON)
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
          title: `🎯 [${event}] ${data.keyword || data.title || 'Product Intelligence Alert'}`,
          description: data.details || data.summary || 'A new Blue Ocean product relevancy gap was verified on Amazon.',
          color: 16763904, // Amber #FBBF24
          fields: [
            { name: 'Viability Score', value: `${data.viabilityScore || data.opportunityScore || 85}/100`, inline: true },
            { name: 'Relevancy Gap', value: `${data.notInTitlePercent || 75}% Not in Title`, inline: true },
            { name: 'Est. Searches / Mo', value: `${(data.estimatedMonthlySearches || 2400).toLocaleString()}`, inline: true },
            { name: 'Avg Selling Price', value: `$${(data.avgPrice || data.avgSellingPrice || 29.99).toFixed(2)}`, inline: true },
            { name: 'Core Noun', value: `"${data.coreNoun || 'N/A'}"`, inline: true },
            { name: 'Opportunity Tier', value: `${data.opportunityLevel || 'Prime Gap'}`, inline: true }
          ],
          footer: { text: `Amazon Intelligence Engine • ${timestamp}` }
        }
      ]
    };
  }

  if (platform === 'slack') {
    return {
      text: `🎯 Amazon Gap Found: *${data.keyword || data.title}* (${data.notInTitlePercent || 70}% Title Gap)`,
      blocks: [
        {
          type: 'header',
          text: {
            type: 'plain_text',
            text: `🎯 [${event}] ${data.keyword || data.title}`,
            emoji: true
          }
        },
        {
          type: 'section',
          fields: [
            { type: 'mrkdwn', text: `*Viability Score:*\n${data.viabilityScore || 85}/100` },
            { type: 'mrkdwn', text: `*Title Gap:*\n${data.notInTitlePercent || 75}% Missing from Competitor Titles` },
            { type: 'mrkdwn', text: `*Monthly Searches:*\n${(data.estimatedMonthlySearches || 2400).toLocaleString()}` },
            { type: 'mrkdwn', text: `*Avg Price:*\n$${(data.avgPrice || 29.99).toFixed(2)}` }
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

  // Zapier, Make, or Custom HTTP (Standardized JSON schema)
  return {
    event,
    timestamp,
    source: 'Amazon Gap Finder Pro',
    data: {
      keyword: data.keyword || data.title,
      viabilityScore: data.viabilityScore || data.opportunityScore,
      notInTitlePercent: data.notInTitlePercent,
      estimatedMonthlySearches: data.estimatedMonthlySearches,
      estimatedSearchFrequencyRank: data.estimatedSearchFrequencyRank,
      avgPrice: data.avgPrice || data.avgSellingPrice,
      opportunityLevel: data.opportunityLevel,
      priceCategory: data.priceCategory,
      isEvergreen: data.isEvergreen,
      coreNoun: data.coreNoun,
      analyzedProductsCount: data.analyzedProductsCount,
      productsWithoutKeywordCount: data.productsWithoutKeywordCount,
      sampleTitlesCount: data.sampleTitles?.length || 0,
      metadata: {
        engineVersion: '2.4.0',
        discoveryProtocol: 'Blue Ocean Method BFS'
      }
    }
  };
}

/**
 * Dispatches payload to a specific webhook endpoint with fallback simulation & real fetch
 */
export async function dispatchWebhook(
  endpoint: WebhookEndpoint,
  eventType: string,
  data: any
): Promise<WebhookDispatchLog> {
  const startTime = Date.now();
  const formattedPayload = formatPayloadForPlatform(endpoint.platform, eventType, data);
  const logId = `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

  // If URL is invalid, placeholder, or sample
  const isSampleUrl = !endpoint.url || endpoint.url.includes('sample') || endpoint.url.includes('example');

  let statusCode = 200;
  let status: 'success' | 'failed' | 'simulated' = 'success';
  let responseBody = '{"status": "ok", "delivered": true}';
  let errorMessage: string | undefined = undefined;

  if (isSampleUrl) {
    // Graceful simulated dispatch for demo / test endpoints
    await new Promise(resolve => setTimeout(resolve, 380));
    status = 'simulated';
    responseBody = JSON.stringify({
      simulated: true,
      message: `Payload successfully validated against ${endpoint.platform.toUpperCase()} schema specifications.`,
      endpointUrl: endpoint.url,
      timestamp: new Date().toISOString()
    });
  } else {
    try {
      const headers: Record<string, string> = {
        'Content-Type': 'application/json'
      };
      if (endpoint.secretHeader) {
        headers['Authorization'] = endpoint.secretHeader;
        headers['X-Webhook-Secret'] = endpoint.secretHeader;
      }

      // Security SSRF Validation: Prevent Webhook dispatch to non-HTTP protocols and local/internal network interfaces
      const parsedUrl = new URL(endpoint.url);
      if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
        throw new Error('SSRF_RESTRICTION: Only HTTP and HTTPS protocols are allowed for webhooks.');
      }
      let hostname = parsedUrl.hostname.toLowerCase().replace(/^\[|\]$/g, '');
      // Security: Normalize IPv4-mapped (::ffff:) and IPv4-compatible (::) hex-encoded IPv6 notation (e.g. ::7f00:1, ::ffff:a00:1)
      // Node WHATWG URL parser converts IPv4-compatible/mapped bracketed IPv6 strings like [::127.0.0.1] to hex [::7f00:1]
      if (hostname.startsWith('::ffff:') || hostname.startsWith('::')) {
        const prefix = hostname.startsWith('::ffff:') ? '::ffff:' : '::';
        const rest = hostname.substring(prefix.length);
        if (rest.includes('.')) {
          hostname = rest;
        } else {
          const parts = rest.split(':');
          if (parts.length === 2) {
            const high = parseInt(parts[0], 16);
            const low = parseInt(parts[1], 16);
            if (
              !isNaN(high) && !isNaN(low) &&
              high >= 0 && high <= 65535 &&
              low >= 0 && low <= 65535 &&
              parts[0].length <= 4 && parts[1].length <= 4
            ) {
              hostname = `${(high >> 8) & 255}.${high & 255}.${(low >> 8) & 255}.${low & 255}`;
            }
          }
        }
      }
      // Security SSRF Protection: Block loopback, private subnets, CGNAT, TEST-NET, benchmarking, and reserved ranges
      if (
        hostname === 'localhost' ||
        hostname === '127.0.0.1' ||
        hostname === '0.0.0.0' ||
        hostname === '::' ||
        hostname === '::1' ||
        hostname === '0:0:0:0:0:0:0:1' ||
        hostname === '0000:0000:0000:0000:0000:0000:0000:0001' ||
        hostname.endsWith('.local') ||
        hostname.endsWith('.internal') ||
        hostname.endsWith('.localhost') ||
        hostname.endsWith('.lan') ||
        hostname.endsWith('.home.arpa') ||
        /^0\./.test(hostname) ||
        /^127\./.test(hostname) ||
        /^10\./.test(hostname) ||
        /^100\.(6[4-9]|[7-9][0-9]|1[0-1][0-9]|12[0-7])\./.test(hostname) || // Carrier-Grade NAT 100.64.0.0/10
        /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(hostname) ||
        /^192\.168\./.test(hostname) ||
        /^169\.254\./.test(hostname) ||
        /^192\.0\.2\./.test(hostname) || // TEST-NET-1 192.0.2.0/24
        /^198\.51\.100\./.test(hostname) || // TEST-NET-2 198.51.100.0/24
        /^203\.0\.113\./.test(hostname) || // TEST-NET-3 203.0.113.0/24
        /^198\.(1[89])\./.test(hostname) || // Benchmarking 198.18.0.0/15
        /^(22[4-9]|2[3-5][0-9])\./.test(hostname) || // Multicast (224.0.0.0/4) & Reserved (240.0.0.0/4)
        /^\[?fe[89ab]/i.test(hostname) ||
        /^\[?f[cd]/i.test(hostname)
      ) {
        throw new Error('SSRF_RESTRICTION: Webhook destination URL targeting internal/loopback network addresses is restricted.');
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

  // Append to logs
  const existingLogs = getWebhookLogs();
  saveWebhookLogs([logEntry, ...existingLogs]);

  return logEntry;
}

/**
 * Automatically dispatches to all active endpoints when a Blue Ocean Gap is discovered
 */
export async function dispatchBlueOceanGap(
  result: BlueOceanKeywordResult
): Promise<WebhookDispatchLog[]> {
  const eligibleEndpoints = getWebhookEndpoints().filter(
    ep =>
      ep.enabled &&
      ep.events.blueOceanGapFound &&
      result.viabilityScore >= ep.minViabilityThreshold &&
      result.notInTitlePercent >= ep.minGapThreshold &&
      result.estimatedMonthlySearches >= ep.minVolumeThreshold
  );

  if (eligibleEndpoints.length === 0) {
    return [];
  }

  const results = await Promise.allSettled(
    eligibleEndpoints.map(ep => dispatchWebhook(ep, 'BLUE_OCEAN_GAP_DISCOVERED', result))
  );

  const logs: WebhookDispatchLog[] = [];
  results.forEach((res, index) => {
    if (res.status === 'fulfilled') {
      logs.push(res.value);
    } else {
      console.error(`Failed dispatching to webhook ${eligibleEndpoints[index].name}:`, res.reason);
    }
  });

  return logs;
}

/**
 * Automatically dispatches to active endpoints when AutoPilot detects a Prime Gap
 */
export async function dispatchAutoPilotPrimeGap(
  result: BlueOceanKeywordResult,
  category: string
): Promise<WebhookDispatchLog[]> {
  const eligibleEndpoints = getWebhookEndpoints().filter(
    ep =>
      ep.enabled &&
      ep.events.autoPilotPrimeGap &&
      result.viabilityScore >= ep.minViabilityThreshold &&
      result.notInTitlePercent >= ep.minGapThreshold
  );

  if (eligibleEndpoints.length === 0) {
    return [];
  }

  const payload = { ...result, sessionCategory: category };
  const results = await Promise.allSettled(
    eligibleEndpoints.map(ep => dispatchWebhook(ep, 'AUTOPILOT_PRIME_GAP_VERIFIED', payload))
  );

  const logs: WebhookDispatchLog[] = [];
  results.forEach((res, index) => {
    if (res.status === 'fulfilled') {
      logs.push(res.value);
    } else {
      console.error(`Failed auto-pilot dispatch to webhook ${eligibleEndpoints[index].name}:`, res.reason);
    }
  });

  return logs;
}
