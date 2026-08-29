import { getMarketplaceLocalization, getLocalizedBrowserHeaders, parseAmazonSerpHtml, ScrapedListing } from './clientLiveScraper';

export class AmazonLiveFetchException extends Error {
  constructor(public code: 'BLOCKED_CAPTCHA' | 'RATE_LIMITED' | 'NETWORK_FAIL', message: string) {
    super(message);
    this.name = 'AmazonLiveFetchException';
  }
}

const CAPTCHA_SIGNATURES = [
  'images-amazon.com/captcha/',
  'Type the characters you see in this image',
  'Type the characters you see in the image',
  'Robot Check',
  'enter the characters you see below',
  'validateCaptcha',
  'server busy'
];

export function detectAmazonChallenge(status: number, html?: string): void {
  if (status === 429) {
    throw new AmazonLiveFetchException('RATE_LIMITED', 'Amazon rate limit encountered (HTTP 429).');
  }

  if (status === 503) {
    throw new AmazonLiveFetchException('BLOCKED_CAPTCHA', 'Amazon service unavailable or challenge required (HTTP 503).');
  }

  if (html) {
    const lowerHtml = html.toLowerCase();
    for (const signature of CAPTCHA_SIGNATURES) {
      if (lowerHtml.includes(signature.toLowerCase())) {
        throw new AmazonLiveFetchException('BLOCKED_CAPTCHA', `Amazon challenge signature detected: ${signature}`);
      }
    }
  }
}

export async function fetchAmazonLiveSerp(
  query: string,
  marketplace: string = 'US',
  categoryAlias: string = 'aps'
): Promise<ScrapedListing[]> {
  const loc = getMarketplaceLocalization(marketplace);
  const alias = (categoryAlias !== 'aps' && !categoryAlias.startsWith('i=')) ? `i=${categoryAlias}` : categoryAlias;
  const targetUrl = `https://www.${loc.domain}/s?k=${encodeURIComponent(query)}&i=${encodeURIComponent(alias)}`;

  const timeoutMs = process.env.NODE_ENV === 'test' ? 800 : 5000;

  try {
    const response = await fetch(targetUrl, {
      method: 'GET',
      headers: getLocalizedBrowserHeaders(loc.marketplace),
      signal: AbortSignal.timeout(timeoutMs)
    });

    detectAmazonChallenge(response.status);

    const html = await response.text();
    detectAmazonChallenge(response.status, html);

    const listings = parseAmazonSerpHtml(html);
    return listings;
  } catch (err: any) {
    if (err instanceof AmazonLiveFetchException) {
      throw err;
    }
    if (err?.name === 'AbortError' || err?.message?.includes('timeout') || err?.code === 'UND_ERR_CONNECT_TIMEOUT') {
      throw new AmazonLiveFetchException('NETWORK_FAIL', `Network timeout fetching Amazon SERP for query "${query}".`);
    }
    throw new AmazonLiveFetchException('NETWORK_FAIL', err?.message || 'Network failure fetching Amazon SERP.');
  }
}

export async function fetchAmazonLiveAutocomplete(
  prefix: string,
  marketplace: string = 'US',
  alias: string = 'aps'
): Promise<string[]> {
  const loc = getMarketplaceLocalization(marketplace);
  const mid = loc.mid;
  const domain = loc.completionHost;
  const targetAlias = (alias !== 'aps' && !alias.startsWith('i=')) ? `i=${alias}` : alias;
  const targetUrl = `https://${domain}/api/2017/suggestions?mid=${mid}&alias=${encodeURIComponent(targetAlias)}&prefix=${encodeURIComponent(prefix)}`;

  const timeoutMs = process.env.NODE_ENV === 'test' ? 800 : 3000;

  try {
    const response = await fetch(targetUrl, {
      method: 'GET',
      headers: getLocalizedBrowserHeaders(loc.marketplace, {
        'Accept': 'application/json, text/plain, */*'
      }),
      signal: AbortSignal.timeout(timeoutMs)
    });

    detectAmazonChallenge(response.status);

    const text = await response.text();
    detectAmazonChallenge(response.status, text);

    let data: any = {};
    try {
      data = JSON.parse(text);
    } catch {
      throw new AmazonLiveFetchException('BLOCKED_CAPTCHA', 'Invalid JSON returned from Amazon suggest endpoint.');
    }

    const suggestions: string[] = [];
    if (data && Array.isArray(data.suggestions)) {
      for (const item of data.suggestions) {
        if (item && item.value && typeof item.value === 'string') {
          suggestions.push(item.value);
        }
      }
    }
    return suggestions;
  } catch (err: any) {
    if (err instanceof AmazonLiveFetchException) {
      throw err;
    }
    if (err?.name === 'AbortError' || err?.message?.includes('timeout')) {
      throw new AmazonLiveFetchException('NETWORK_FAIL', `Network timeout fetching Amazon suggestions for prefix "${prefix}".`);
    }
    throw new AmazonLiveFetchException('NETWORK_FAIL', err?.message || 'Network failure fetching Amazon suggestions.');
  }
}
