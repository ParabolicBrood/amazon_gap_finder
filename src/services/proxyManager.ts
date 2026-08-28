/**
 * Residential Proxy Manager service.
 * Integrates with Residential Proxy APIs (Bright Data, Smartproxy, IPRoyal)
 * and configures IP rotation on every single request with 'Residential' session tagging.
 */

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
    this.defaultServer = process.env.RESIDENTIAL_PROXY_URL || process.env.SCRAPING_PROXY_URL || "brd.superproxy.io:33335";
    this.defaultUser = process.env.RESIDENTIAL_PROXY_USER || process.env.SCRAPING_PROXY_USER || "";
    this.defaultPass = process.env.RESIDENTIAL_PROXY_PASS || process.env.SCRAPING_PROXY_PASS || "";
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

  public getPlaywrightProxySettings() {
    const proxy = this.getRotatingProxy();
    return {
      server: `http://${proxy.server}`,
      username: proxy.username,
      password: proxy.password
    };
  }
}

export const proxyManager = new ProxyManager();
