import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createExpressApp } from '../../server';
import fs from 'fs';
import path from 'path';

function getAllSourceFiles(dir: string, fileList: string[] = []): string[] {
  const files = fs.readdirSync(dir);
  for (const file of files) {
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    if (stat.isDirectory()) {
      getAllSourceFiles(filePath, fileList);
    } else if (/\.(ts|tsx|js|jsx)$/.test(file) && !file.includes('.test.') && !file.includes('.spec.')) {
      fileList.push(filePath);
    }
  }
  return fileList;
}

describe('Zero-Mock Purity & Security Verification Gate', () => {
  it('1. Asserts zero mock fallback functions or placeholder brand names exist in src/', () => {
    const srcDir = path.resolve(process.cwd(), 'src');
    const sourceFiles = getAllSourceFiles(srcDir);

    const forbiddenPatterns = [
      'generateMock',
      'getMockCompetitor',
      'mockCompetitors',
      'fallbackResults',
      'DEMO / MOCK DATA FALLBACK',
      'ApexCraft',
      'NutraPure',
      'CoreGear',
      'Zenith Labs',
      'NatureWell',
      'HomeBasics',
      'OmniGear',
      'PrimeChoice',
      'Tealyra',
      'JadeLeaf',
      'ZenMatcha',
      'MatchaDNA'
    ];

    for (const filePath of sourceFiles) {
      const relativePath = path.relative(process.cwd(), filePath);
      const content = fs.readFileSync(filePath, 'utf8');

      for (const pattern of forbiddenPatterns) {
        expect(
          content,
          `File ${relativePath} contains forbidden mock or placeholder reference: "${pattern}"`
        ).not.toContain(pattern);
      }
    }
  });

  it('2. Asserts API calls to /api/serp and /api/amazon-suggest fail closed with error payload when blocked', async () => {
    const app = createExpressApp();

    const originalFetch = global.fetch;
    global.fetch = (async () => {
      return new Response('<html><body>validateCaptcha Robot Check</body></html>', {
        status: 200,
        statusText: 'OK'
      });
    }) as any;

    try {
      const serpRes = await request(app).get('/api/serp?keyword=blocked_keyword');
      expect(serpRes.status).toBe(503);
      expect(serpRes.body).toEqual({
        success: false,
        error: 'AMAZON_BLOCKED_OR_UNAVAILABLE',
        message: expect.stringContaining('Unable to connect to live Amazon endpoints')
      });
      expect(serpRes.body.listings).toBeUndefined();

      const suggestRes = await request(app).get('/api/amazon-suggest?q=blocked_keyword');
      expect(suggestRes.status).toBe(503);
      expect(suggestRes.body).toEqual({
        success: false,
        error: 'AMAZON_BLOCKED_OR_UNAVAILABLE',
        message: expect.stringContaining('Unable to connect to live Amazon endpoints')
      });
      expect(suggestRes.body.suggestions).toBeUndefined();
    } finally {
      global.fetch = originalFetch;
    }
  });
});
