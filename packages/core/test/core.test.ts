import { describe, it, expect } from 'vitest';
import { CORE_VERSION, createEntry } from '../src/index.js';

describe('core', () => {
  it('exposes a version', () => {
    expect(CORE_VERSION).toBe('0.1.0');
  });

  it('creates an entry with a deterministic id', () => {
    const e = createEntry({
      agent: 'a', tool: 't', action: 'x', approver: 'u',
      timestamp: '2024-01-01T00:00:00Z', cost: 0.5, outcome: 'approved',
    });
    expect(e.id).toContain('a');
    expect(e.outcome).toBe('approved');
  });
});
