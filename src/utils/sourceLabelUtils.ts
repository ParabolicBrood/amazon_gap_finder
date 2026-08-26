// src/utils/sourceLabelUtils.ts
// Shared source-label utilities ensuring strict truth-in-data compliance.

export interface SourceLabelInfo {
  displayLabel: string;
  isObserved: boolean;
  isDemoFixture: boolean;
  sourceName: string;
  timestampFormatted?: string;
}

/**
 * Generates strict source labels:
 * - Demo fixtures: "Demo fixture — not marketplace data"
 * - Modeled outputs: "Modeled estimate"
 * - Imported data: exact source and import timestamp
 */
export function getSourceLabelInfo(opts: {
  sourceName?: string;
  isObserved?: boolean;
  isDemoFixture?: boolean;
  retrievedTimestamp?: number;
  classification?: string;
}): SourceLabelInfo {
  const isDemo = opts.isDemoFixture || opts.sourceName?.toLowerCase().includes('demo') || opts.classification === 'demo fixture';
  const isObs = opts.isObserved ?? false;
  const source = opts.sourceName || (isDemo ? 'Demo Fixture Dataset' : isObs ? 'Approved Marketplace Data' : 'Modeled Heuristic Engine');
  const timestamp = opts.retrievedTimestamp || Date.now();
  const timeFormatted = new Date(timestamp).toLocaleString();

  if (isDemo) {
    return {
      displayLabel: "Demo fixture — not marketplace data",
      isObserved: false,
      isDemoFixture: true,
      sourceName: source,
      timestampFormatted: timeFormatted
    };
  }

  if (!isObs) {
    return {
      displayLabel: "Modeled estimate",
      isObserved: false,
      isDemoFixture: false,
      sourceName: source,
      timestampFormatted: timeFormatted
    };
  }

  return {
    displayLabel: `Imported from ${source} at ${timeFormatted}`,
    isObserved: true,
    isDemoFixture: false,
    sourceName: source,
    timestampFormatted: timeFormatted
  };
}

/**
 * No provider name is displayed unless an actual approved provider request returned the data.
 */
export function getAllowedProviderName(providerName: string, apiCallSuccessful: boolean, isDemoFixture?: boolean): string | null {
  if (!apiCallSuccessful || isDemoFixture) {
    return null;
  }
  const approvedProviders = ['Keepa API', 'SP-API', 'Amazon Autocomplete'];
  if (approvedProviders.includes(providerName)) {
    return providerName;
  }
  return null;
}

/**
 * No opportunity can be labeled Prime Gap based only on demo or low-confidence data.
 */
export function canBePrimeGap(isObserved: boolean, confidenceScore: number, isDemoFixture?: boolean): boolean {
  if (isDemoFixture) return false;
  if (!isObserved) return false;
  if (confidenceScore < 80) return false;
  return true;
}
