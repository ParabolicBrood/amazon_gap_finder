// src/services/security/csvSanitizer.ts
// Multi-Vector Threat Neutralization Engine for CSV / Spreadsheet Ingestion
// Neutralizes Formula Injection, XSS, Control Characters, and Prototype Pollution

import DOMPurify from 'dompurify';

let nodeDOMPurifyInstance: any = null;

function getPurifier(): any {
  if (typeof window !== 'undefined' && typeof (DOMPurify as any).sanitize === 'function') {
    return DOMPurify;
  }
  if (!nodeDOMPurifyInstance) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const { JSDOM } = require('jsdom');
      const dom = new JSDOM('<!DOCTYPE html>');
      nodeDOMPurifyInstance = (DOMPurify as any)(dom.window);
    } catch {
      nodeDOMPurifyInstance = null;
    }
  }
  return nodeDOMPurifyInstance;
}

/**
 * Prototype Pollution Containment Gate
 * Rejects unsafe object keys matching __proto__, constructor, prototype
 */
export function isDangerousPrototypeKey(key: string): boolean {
  if (!key) return false;
  const k = String(key).trim().toLowerCase();
  return k === '__proto__' || k === 'constructor' || k === 'prototype';
}

/**
 * Control Character Sanitization: Strips [\x00-\x1F\x7F-\x9F]
 */
export function stripControlCharacters(str: string): string {
  if (!str) return '';
  return str.replace(/[\x00-\x1F\x7F-\x9F]/g, '');
}

/**
 * XSS & Script Tag Neutralization using DOMPurify
 */
export function sanitizeXss(str: string): string {
  if (!str) return '';
  let cleaned = stripControlCharacters(str);

  // Fast-path for clean strings without HTML tags or entities
  if (!cleaned.includes('<') && !cleaned.includes('>') && !cleaned.includes('&')) {
    return cleaned.trim();
  }

  // Pre-normalize entity-encoded angle brackets so DOMPurify detects and strips hidden HTML/script tags
  cleaned = cleaned
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>');

  try {
    const purifier = getPurifier();
    if (purifier && typeof purifier.sanitize === 'function') {
      cleaned = purifier.sanitize(cleaned, { ALLOWED_TAGS: [], ALLOWED_ATTR: [] });
    } else {
      cleaned = cleaned.replace(/<[^>]*>/g, '');
    }
  } catch {
    cleaned = cleaned.replace(/<[^>]*>/g, '');
  }

  // Decode leftover text entities
  cleaned = cleaned
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&apos;/gi, "'")
    .replace(/&#47;/gi, '/')
    .replace(/&#x2F;/gi, '/')
    .replace(/&nbsp;/gi, ' ');

  return cleaned.trim();
}

/**
 * CSV / Spreadsheet Formula Injection Gate:
 * Detects leading characters: =, +, -, @, \t, \r, |
 * Strips dangerous DDE / CMD tokens (=cmd|, =WEBSERVICE, =HYPERLINK, =POWERSHELL)
 * Prepends single quote ' to force text treatment in spreadsheet software
 */
export interface FormulaSanitiseResult {
  sanitized: string;
  neutralized: boolean;
  threatDetails?: string;
}

export function sanitizeFormulaInjection(val: string): FormulaSanitiseResult {
  if (!val) return { sanitized: '', neutralized: false };

  // Check raw string before trimming for leading control/tab/carriage return formula triggers
  const firstChar = val.charAt(0);
  const isFormulaTrigger = ['=', '+', '-', '@', '\t', '\r', '|'].includes(firstChar) || /^[=+\-@\t\r|]/.test(val.trim());

  if (!isFormulaTrigger) {
    return { sanitized: val, neutralized: false };
  }

  let cleaned = val;

  // Strip dangerous DDE / cmd tokens (=cmd|, =WEBSERVICE, =HYPERLINK, =POWERSHELL)
  const ddeRegex = /=?(cmd|WEBSERVICE|HYPERLINK|POWERSHELL)(\||\()?/gi;
  const hadDde = ddeRegex.test(cleaned);
  cleaned = cleaned.replace(ddeRegex, '');

  // Strip leading formula trigger characters that remain after token stripping
  cleaned = cleaned.replace(/^[=+\-@\t\r|]+/, '');

  // Prepend single quote to force text treatment
  const finalSanitized = `'` + cleaned.trim();

  return {
    sanitized: finalSanitized,
    neutralized: true,
    threatDetails: hadDde ? `DDE Command Token Neutralized in "${val}"` : `Formula Injection Prefix Neutralized in "${val}"`
  };
}

/**
 * ASIN Validation & Neutralization: ^[A-Z0-9]{10}$
 */
export function validateAndSanitizeAsin(asinRaw?: string): string | null {
  if (!asinRaw) return null;
  const cleaned = sanitizeXss(asinRaw).replace(/["']/g, '').trim().toUpperCase();
  if (/^[A-Z0-9]{10}$/.test(cleaned)) {
    return cleaned;
  }
  return null;
}

/**
 * Positive Integer / Float Coercion Gate with Clamping for NaN / Infinity
 */
export function coercePositiveInteger(val: any): number {
  if (val === null || val === undefined) return 0;
  if (typeof val === 'number') {
    if (!isFinite(val) || isNaN(val)) return 0;
    return Math.max(0, Math.floor(val));
  }
  const str = String(val).replace(/[$€£,\s"'%]/g, '').trim();
  if (!str || str === '-') return 0;
  const num = parseInt(str, 10);
  if (isNaN(num) || !isFinite(num)) return 0;
  return Math.max(0, num);
}

/**
 * Strict Keyword Phrase Sanitization & Validation Gate:
 * Keyword Phrase Regex: ^[a-zA-Z0-9\s\-_.,/&%()+'"]{1,250}$
 */
export interface KeywordSanitizeResult {
  keyword: string;
  neutralizedThreats: string[];
  isInvalid: boolean;
  errorMessage?: string;
}

export function sanitizeKeywordPhrase(rawVal: string): KeywordSanitizeResult {
  const threats: string[] = [];
  if (!rawVal || typeof rawVal !== 'string') {
    return { keyword: '', neutralizedThreats: [], isInvalid: true, errorMessage: 'Empty or non-string keyword.' };
  }

  let current = rawVal;

  // 1. Check control characters
  const cleanCtrl = stripControlCharacters(current);
  if (cleanCtrl !== current) {
    threats.push(`Control characters stripped from "${rawVal}"`);
    current = cleanCtrl;
  }

  // 2. Check XSS / HTML tags
  const cleanXss = sanitizeXss(current);
  if (cleanXss !== current) {
    threats.push(`XSS/Script vectors neutralized from "${rawVal}"`);
    current = cleanXss;
  }

  // 3. Formula Injection Neutralization
  const formulaRes = sanitizeFormulaInjection(current);
  if (formulaRes.neutralized) {
    if (formulaRes.threatDetails) {
      threats.push(formulaRes.threatDetails);
    }
    current = formulaRes.sanitized;
  }

  // 4. Keyword length & character range check
  // Remove prepended single quote if evaluating keyword text content for character validation
  const testVal = current.startsWith("'") ? current.substring(1) : current;
  if (!testVal || testVal.length < 2) {
    return { keyword: current, neutralizedThreats: threats, isInvalid: true, errorMessage: 'Keyword phrase too short (< 2 chars).' };
  }
  if (testVal.length > 250) {
    return { keyword: current.substring(0, 250), neutralizedThreats: [...threats, 'Keyword truncated to 250 chars'], isInvalid: false };
  }

  // Validate character allowlist: ^[a-zA-Z0-9\s\-_.,/&%()+'"]{1,250}$
  const allowedPattern = /^[a-zA-Z0-9\s\-_.,/&%()+'"]{1,250}$/;
  if (!allowedPattern.test(testVal)) {
    // Clean forbidden characters
    const sanitizedChars = testVal.replace(/[^a-zA-Z0-9\s\-_.,/&%()+'"]/g, '').trim();
    if (!sanitizedChars || sanitizedChars.length < 2) {
      return { keyword: current, neutralizedThreats: threats, isInvalid: true, errorMessage: 'Keyword contains forbidden characters.' };
    }
    const finalKw = current.startsWith("'") ? `'` + sanitizedChars : sanitizedChars;
    threats.push(`Forbidden characters stripped from "${testVal}"`);
    return { keyword: finalKw, neutralizedThreats: threats, isInvalid: false };
  }

  return { keyword: current, neutralizedThreats: threats, isInvalid: false };
}

/**
 * Prototype Pollution Safe JSON Parser
 * Parses JSON strings while stripping prototype polluting keys (__proto__, constructor, prototype)
 */
export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw || typeof raw !== 'string') return fallback;
  try {
    const parsed = JSON.parse(raw, (key, value) => {
      if (isDangerousPrototypeKey(key)) {
        return undefined; // Drop dangerous prototype keys
      }
      return value;
    });
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

/**
 * Filename Sanitization Gate:
 * Neutralizes path traversal (../, ..\), control characters, XSS vectors, and formula injection prefixes
 */
export function sanitizeFileName(rawName?: string | null): string {
  if (!rawName || typeof rawName !== 'string') {
    return 'uploaded_file.csv';
  }

  let name = rawName;

  // 1. Strip <script>...</script> blocks and HTML tags before path splitting
  name = name
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]*>/g, '');

  // 2. Strip path traversal and directory paths
  name = name.replace(/^.*[\\/]/, '').replace(/\.\.+/g, '');

  // 3. Strip control characters and sanitize XSS
  name = sanitizeXss(name);

  // 4. Neutralize leading formula injection triggers (=, +, -, @, |, \t, \r)
  name = name.replace(/^[=+\-@\t\r|]+/, '');

  // 5. Truncate to reasonable maximum length (100 chars)
  name = name.trim().substring(0, 100);

  if (!name) {
    return 'uploaded_file.csv';
  }

  return name;
}
