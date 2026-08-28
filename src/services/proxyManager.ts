import { HttpsProxyAgent } from 'https-proxy-agent';
import { ScrapingProxyConfig } from '../types/settings';

export interface ProxyConfig {
  server: string;
  username?: string;
  password?: string;
  sessionId?: string;
}

export class ProxyManager {
  private defaultServer: string;
  private defaultUser: string;
  private defaultPass: string;
  private provider: 'brightdata' | 'smartproxy' | 'iproyal' | 'custom';

  constructor() {
    this.defaultServer = process.env.RESIDENTIAL_PROXY_URL || "brd.superproxy.io:33335";
    this.defaultUser = process.env.RESIDENTIAL_PROXY_USER || "brd-customer-hl_abc123-zone-residential";
    this.defaultPass = process.env.RESIDENTIAL_PROXY_PASS || "proxy_secret_key";
    this.provider = (process.env.PROXY_PROVIDER as any) || "brightdata";
  }

  /**
   * Generates a proxy configuration with a unique session ID / random rotation
   * to ensure a fresh residential IP is assigned on every single request.
   */
  public getRotatingProxy(): ProxyConfig {
    const uniqueSessionId = `sess_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    
    let username = this.defaultUser;
    if (this.provider === 'brightdata' || username.includes('zone-')) {
      if (!username.includes('-session-')) {
        username = `${username}-session-${uniqueSessionId}`;
      } else {
        username = username.replace(/-session-[a-z0-9_]+/i, `-session-${uniqueSessionId}`);
      }
    } else if (this.provider === 'smartproxy') {
      username = `${this.defaultUser}-session-${uniqueSessionId}`;
    }

    return {
      server: this.defaultServer,
      username,
      password: this.defaultPass,
      sessionId: uniqueSessionId
    };
  }

  public getPlaywrightProxySettings(customConfig?: ScrapingProxyConfig | null) {
    if (customConfig && customConfig.enabled && customConfig.host) {
      const protocol = customConfig.protocol || 'http://';
      const cleanProtocol = protocol.replace('://', '');
      const port = customConfig.port ? `:${customConfig.port}` : '';
      return {
        server: `${cleanProtocol}://${customConfig.host}${port}`,
        username: customConfig.username || undefined,
        password: customConfig.password || undefined
      };
    }

    const proxy = this.getRotatingProxy();
    return {
      server: `http://${proxy.server}`,
      username: proxy.username,
      password: proxy.password
    };
  }

  /**
   * Constructs full proxy URL string from custom config or process.env.
   * NEVER exposes password when masked.
   */
  public getProxyUrl(customConfig?: ScrapingProxyConfig | null): string | null {
    if (customConfig && customConfig.enabled && customConfig.host) {
      const proto = customConfig.protocol || 'http://';
      const host = customConfig.host;
      const port = customConfig.port ? `:${customConfig.port}` : '';
      if (customConfig.username && customConfig.password) {
        return `${proto}${encodeURIComponent(customConfig.username)}:${encodeURIComponent(customConfig.password)}@${host}${port}`;
      }
      if (customConfig.username) {
        return `${proto}${encodeURIComponent(customConfig.username)}@${host}${port}`;
      }
      return `${proto}${host}${port}`;
    }

    const envProxy = process.env.SCRAPING_PROXY_URL || process.env.RESIDENTIAL_PROXY_URL;
    if (envProxy) {
      if (!envProxy.startsWith('http://') && !envProxy.startsWith('https://') && !envProxy.startsWith('socks5://')) {
        return `http://${envProxy}`;
      }
      return envProxy;
    }

    return null;
  }

  /**
   * Safely masks proxy credentials in URL strings for logging and client responses.
   */
  public maskProxyUrl(proxyUrl: string | null): string {
    if (!proxyUrl) return 'Direct Connection (No Proxy)';
    try {
      return proxyUrl.replace(/:\/\/(.*?):(.*?)@/, (_match, user, _pass) => {
        return `://${user}:***@`;
      });
    } catch {
      return 'Proxy Configured (Masked)';
    }
  }

  /**
   * Returns an HttpsProxyAgent instance if proxy is configured, or undefined for direct connection.
   */
  public getProxyAgent(customConfig?: ScrapingProxyConfig | null): HttpsProxyAgent<string> | undefined {
    const proxyUrl = this.getProxyUrl(customConfig);
    if (!proxyUrl) return undefined;
    try {
      return new HttpsProxyAgent(proxyUrl);
    } catch (err) {
      console.error('Failed to instantiate HttpsProxyAgent:', err);
      return undefined;
    }
  }
}

export const proxyManager = new ProxyManager();
