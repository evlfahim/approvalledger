import { describe, it, expect } from 'vitest';
import { toCsv, toMarkdown, replay } from '../src/export.js';
import type { LedgerEntry } from '../src/schema.js';

const e = (over: Partial<LedgerEntry>): LedgerEntry => ({
  version: 1, id: 'id1', agent: 'a', tool: 't', action: 'do', approver: 'bob',
  timestamp: '2026-01-01T00:00:00.000Z', cost: 1, outcome: 'approved',
  prevHash: '0'.repeat(64), hash: 'a'.repeat(64), ...over,
});

describe('export', () => {
  it('CSV is byte-identical and escapes commas/quotes', () => {
    const entries = [e({ action: 'say "hi", ok' }), e({ id: 'id2', agent: 'b', cost: 2.5, outcome: 'denied' })];
    const csv = toCsv(entries);
    expect(csv).toContain('"say ""hi"", ok"');
    expect(csv.split('\n').filter(Boolean)).toHaveLength(3);
    expect(toCsv(entries)).toBe(csv);
  });
  it('Markdown contains table rows and is deterministic', () => {
    const entries = [e({}), e({ id: 'id2', agent: 'b' })];
    const md = toMarkdown(entries);
    expect(md).toContain('# ApprovalLedger Export');
    expect(md).toContain('| 2 |');
    expect(toMarkdown(entries)).toBe(md);
  });
  it('replay aggregates deterministically', () => {
    const entries = [e({ agent: 'a', cost: 1 }), e({ id: 'id2', agent: 'b', cost: 2, outcome: 'denied' }), e({ id: 'id3', agent: 'a', cost: 3 })];
    const r = replay(entries);
    expect(r.entries).toBe(3);
    expect(r.totalCost).toBe(6);
    expect(r.byAgent).toEqual({ a: { count: 2, cost: 4 }, b: { count: 1, cost: 2 } });
    expect(r.byOutcome).toEqual({ approved: 2, denied: 1 });
    expect(r.finalHash).toBe(entries[2].hash);
    expect(replay(entries)).toEqual(r);
  });
  it('replay of empty ledger', () => {
    const r = replay([]);
    expect(r.entries).toBe(0);
    expect(r.totalCost).toBe(0);
    expect(r.finalHash).toBe('');
  });
});
