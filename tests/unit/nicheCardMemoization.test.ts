import { describe, it, expect } from 'vitest';
import React from 'react';
import { NicheCard } from '../../src/components/NicheCard';

describe('NicheCard Memoization', () => {
  it('should be wrapped in React.memo', () => {
    // Check if NicheCard is a memoized component (type object has $$typeof matching Symbol.for('react.memo'))
    expect((NicheCard as any).$$typeof).toBe(Symbol.for('react.memo'));
  });
});
