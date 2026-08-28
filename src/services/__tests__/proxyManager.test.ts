import { describe, it, expect } from 'vitest';
import { ProxyManager } from '../proxyManager';

describe('ProxyManager Custom Integration', () => {
  it('should mask proxy passwords correctly', () => {
    const manager = new ProxyManager();
    const proxyUrl = 'http://user123:secretPass123@185.130.104.2:8080';
    const masked = manager.maskProxyUrl(proxyUrl);
    expect(masked).toBe('http://user123:***@185.130.104.2:8080');
    expect(masked).not.toContain('secretPass123');
  });

  it('should generate custom proxy url from config', () => {
    const manager = new ProxyManager();
    const config = {
      enabled: true,
      protocol: 'socks5://' as const,
      host: 'proxy.example.com',
      port: 1080,
      username: 'myuser',
      password: 'mypassword'
    };
    const url = manager.getProxyUrl(config);
    expect(url).toBe('socks5://myuser:mypassword@proxy.example.com:1080');
  });

  it('should return null when custom proxy is disabled and no env set', () => {
    const manager = new ProxyManager();
    const config = {
      enabled: false,
      protocol: 'http://' as const,
      host: 'proxy.example.com',
      port: 8080
    };
    delete process.env.SCRAPING_PROXY_URL;
    delete process.env.RESIDENTIAL_PROXY_URL;
    const url = manager.getProxyUrl(config);
    expect(url).toBeNull();
  });
});
