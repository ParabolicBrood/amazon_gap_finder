export type ProxyProtocol = 'http://' | 'https://' | 'socks5://';

export interface ScrapingProxyConfig {
  enabled: boolean;
  protocol: ProxyProtocol;
  host: string;
  port: number | string;
  username?: string;
  password?: string;
}

export interface ProxyTestResult {
  marketplace: 'US' | 'UK' | 'DE' | 'CA';
  success: boolean;
  status?: number;
  latencyMs: number;
  ipStatus?: string;
  message: string;
}

export const DEFAULT_PROXY_CONFIG: ScrapingProxyConfig = {
  enabled: false,
  protocol: 'http://',
  host: '',
  port: 8080,
  username: '',
  password: ''
};
