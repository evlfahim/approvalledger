import { readFile, appendFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { entrySchema, SCHEMA_VERSION, type LedgerEntry, type NewEntry } from './schema.js';
import { hashEntry, GENESIS_HASH } from './hash.js';

export async function readEntries(filePath: string): Promise<LedgerEntry[]> {
  let raw: string;
  try {
    raw = await readFile(filePath, 'utf8');
  } catch (err: any) {
    if (err?.code === 'ENOENT') return [];
    throw err;
  }
  const entries: LedgerEntry[] = [];
  const lines = raw.split('\n').filter((l) => l.trim().length > 0);
  for (let i = 0; i < lines.length; i++) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(lines[i]);
    } catch {
      throw new Error(`Ledger line ${i + 1}: invalid JSON`);
    }
    const result = entrySchema.safeParse(parsed);
    if (!result.success) {
      throw new Error(`Ledger line ${i + 1}: schema violation: ${result.error.message}`);
    }
    entries.push(result.data);
  }
  return entries;
}

export async function appendEntry(filePath: string, partial: NewEntry): Promise<LedgerEntry> {
  const existing = await readEntries(filePath);
  const prevHash = existing.length === 0 ? GENESIS_HASH : existing[existing.length - 1].hash;
  const base = {
    version: SCHEMA_VERSION as 1,
    id: randomUUID(),
    agent: partial.agent,
    tool: partial.tool,
    action: partial.action,
    approver: partial.approver,
    timestamp: partial.timestamp,
    cost: partial.cost,
    outcome: partial.outcome,
    prevHash,
  };
  const hash = hashEntry(base);
  const entry: LedgerEntry = { ...base, hash };
  const parsed = entrySchema.parse(entry);
  await mkdir(dirname(filePath), { recursive: true });
  await appendFile(filePath, JSON.stringify(parsed) + '\n', 'utf8');
  return parsed;
}

export interface VerifyResult {
  ok: boolean;
  entries: number;
  errors: string[];
}

export async function verifyLedger(filePath: string): Promise<VerifyResult> {
  const errors: string[] = [];
  let entries: LedgerEntry[];
  try {
    entries = await readEntries(filePath);
  } catch (err: any) {
    return { ok: false, entries: 0, errors: [err.message] };
  }
  let prev = GENESIS_HASH;
  for (let i = 0; i < entries.length; i++) {
    const e = entries[i];
    if (e.prevHash !== prev) errors.push(`entry ${i + 1} (${e.id}): prevHash mismatch`);
    const { hash, ...rest } = e;
    if (hashEntry(rest) !== hash) errors.push(`entry ${i + 1} (${e.id}): hash mismatch`);
    prev = e.hash;
  }
  return { ok: errors.length === 0, entries: entries.length, errors };
}
