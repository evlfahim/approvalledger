import { describe, it, expect } from 'vitest';
import { evaluatePolicy, spentForAgent } from '../src/index.js';
import type { LedgerEntry } from '../src/index.js';

const mk = (agent: string, cost: number): LedgerEntry => ({
  version: 1, id: Math.random().toString(36).slice(2), agent, tool: 't', action: 'a',
  approver: 'u', timestamp: '2024-01-01T00:00:00Z', cost, outcome: 'approved',
  prevHash: '0'.repeat(64), hash: '0'.repeat(64),
});

describe('policy', () => {
  it('allows when projected spend is low', () => {
    const r = evaluatePolicy({ agent: 'a', cost: 1, budget: 10, entries: [mk('a', 1)] });
    expect(r.decision).toBe('allow');
    expect(r.spent).toBe(1);
    expect(r.projected).toBe(2);
  });
  it('asks when above threshold', () => {
    const r = evaluatePolicy({ agent: 'a', cost: 2, budget: 10, entries: [mk('a', 7)] });
    expect(r.decision).toBe('ask');
  });
  it('denies when over budget', () => {
    const r = evaluatePolicy({ agent: 'a', cost: 4, budget: 10, entries: [mk('a', 8)] });
    expect(r.decision).toBe('deny');
  });
  it('ignores other agents', () => {
    const r = evaluatePolicy({ agent: 'a', cost: 1, budget: 10, entries: [mk('b', 100)] });
    expect(r.spent).toBe(0);
    expect(r.decision).toBe('allow');
  });
  it('spentForAgent sums only matching agent', () => {
    expect(spentForAgent([mk('a', 1), mk('a', 2), mk('b', 5)], 'a')).toBe(3);
  });
  it('rejects invalid budget/cost', () => {
    expect(() => evaluatePolicy({ agent: 'a', cost: 1, budget: -1, entries: [] })).toThrow();
    expect(() => evaluatePolicy({ agent: 'a', cost: -1, budget: 10, entries: [] })).toThrow();
  });
});
