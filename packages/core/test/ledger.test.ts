import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, rm, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { appendEntry, readEntries, verifyLedger, entrySchema, GENESIS_HASH } from '../src/index.js';

let dir: string;
let file: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ledger-'));
  file = join(dir, 'ledger.jsonl');
});
afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

const base = {
  agent: 'agent-1', tool: 'shell', action: 'run tests', approver: 'user',
  timestamp: '2024-01-01T00:00:00Z', cost: 0.5, outcome: 'approved' as const,
};

describe('schema', () => {
  it('rejects invalid entries', () => {
    expect(entrySchema.safeParse({ ...base, version: 1, id: 'x', prevHash: '0'.repeat(64), hash: '0'.repeat(64), agent: '' }).success).toBe(false);
    expect(entrySchema.safeParse({ ...base, version: 1, id: 'x', prevHash: '0'.repeat(64), hash: '0'.repeat(64), cost: -1 }).success).toBe(false);
  });
});

describe('append/read/verify', () => {
  it('appends entries with hash chain and verifies', async () => {
    const e1 = await appendEntry(file, base);
    const e2 = await appendEntry(file, { ...base, action: 'second', timestamp: '2024-01-01T00:01:00Z' });
    expect(e1.prevHash).toBe(GENESIS_HASH);
    expect(e2.prevHash).toBe(e1.hash);
    expect(e1.hash).toMatch(/^[0-9a-f]{64}$/);
    const entries = await readEntries(file);
    expect(entries).toHaveLength(2);
    const v = await verifyLedger(file);
    expect(v.ok).toBe(true);
    expect(v.entries).toBe(2);
  });

  it('detects tampering', async () => {
    await appendEntry(file, base);
    await appendEntry(file, { ...base, action: 'second', timestamp: '2024-01-01T00:01:00Z' });
    const raw = await readFile(file, 'utf8');
    const lines = raw.trim().split('\n');
    const e = JSON.parse(lines[0]);
    e.cost = 999;
    lines[0] = JSON.stringify(e);
    await writeFile(file, lines.join('\n') + '\n');
    const v = await verifyLedger(file);
    expect(v.ok).toBe(false);
    expect(v.errors.length).toBeGreaterThan(0);
  });

  it('returns empty for missing file', async () => {
    expect(await readEntries(join(dir, 'nope.jsonl'))).toEqual([]);
  });
});

describe('verifyLedger detailed', () => {
  it('reports missing ledger distinctly', async () => {
    const v = await verifyLedger(join(dir, 'nope.jsonl'));
    expect(v.missing).toBe(true);
    expect(v.ok).toBe(false);
    expect(v.entries).toBe(0);
  });

  it('reports empty ledger as ok with zero entries', async () => {
    await writeFile(file, '');
    const v = await verifyLedger(file);
    expect(v.missing).toBe(false);
    expect(v.ok).toBe(true);
    expect(v.entries).toBe(0);
    expect(v.corruptLines).toBe(0);
  });

  it('counts corrupt lines and keeps valid entries', async () => {
    await appendEntry(file, base);
    await appendEntry(file, { ...base, action: 'second', timestamp: '2024-01-01T00:01:00Z' });
    const raw = await readFile(file, 'utf8');
    const lines = raw.trim().split('\n');
    lines.push('not json');
    lines.push('{"version":1,"id":"x"}');
    await writeFile(file, lines.join('\n') + '\n');
    const v = await verifyLedger(file);
    expect(v.missing).toBe(false);
    expect(v.entries).toBe(2);
    expect(v.corruptLines).toBe(2);
    expect(v.ok).toBe(false);
    expect(v.errors.some((e) => e.includes('line 3'))).toBe(true);
  });
});
