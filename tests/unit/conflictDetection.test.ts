import { describe, it, expect } from 'vitest';
import { detectDataConflict, formatEvidenceTag } from '../../src/services/dataSanitizer';

describe('Data Integrity & Conflict Detection', () => {
  it('should flag data conflict when Helium 10 (86,000) differs from SERP (4,300) by >30%', () => {
    const conflict = detectDataConflict(
      'Search Volume',
      { name: 'Live SERP Velocity', value: 4300 },
      { name: 'Helium 10', value: 86000 }
    );

    expect(conflict.hasConflict).toBe(true);
    expect(conflict.variancePct).toBeGreaterThan(30);
    expect(conflict.formattedAlertText).toContain('🚨 DATA CONFLICT DETECTED');
    expect(conflict.recommendedValue).toBe(4300);
  });

  it('should NOT flag conflict when metrics are within 30%', () => {
    const noConflict = detectDataConflict(
      'Search Volume',
      { name: 'Live SERP Velocity', value: 4300 },
      { name: 'Amazon Brand Analytics', value: 5000 }
    );

    expect(noConflict.hasConflict).toBe(false);
  });

  it('should format standardized evidence tags correctly', () => {
    expect(formatEvidenceTag('OBSERVED')).toBe('[OBSERVED]');
    expect(formatEvidenceTag('CALCULATED')).toBe('[CALCULATED]');
    expect(formatEvidenceTag('ESTIMATED')).toBe('[ESTIMATED]');
    expect(formatEvidenceTag('ASSUMED')).toBe('[ASSUMED]');
  });
});
