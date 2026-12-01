import { readFile, appendFile, mkdir } from 'node:fs/promises';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { entrySchema, SCHEMA_VERSION, type LedgerEntry, type NewEntry } from './schema.js';
import { hashEntry, GENESIS_HASH } from './hash.js';

export interface CorruptLine {
  line: number;
  error: string;
}

export interface DetailedRead {
  missing: boolean;
  entries: LedgerEntry[];
  corrupt: CorruptLine[];
}

export async function readEntriesDetailed(filePath: string): Promise<DetailedRead> {
  let raw: string;
  try {
    raw = await readFile(filePath, 'utf8');
  } catch (err: any) {
    if (err?.code === 'ENOENT') return { missing: true, entries: [], corrupt: [] };
    throw err;
  }
  const entries: LedgerEntry[] = [];
  const corrupt: CorruptLine[] = [];
  const lines = raw.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.trim().length === 0) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      corrupt.push({ line: i + 1, error: 'invalid JSON' });
      continue;
    }
    const result = entrySchema.safeParse(parsed);
    if (!result.success) {
      corrupt.push({ line: i + 1, error: `schema violation: ${result.error.message}` });
      continue;
    }
    entries.push(result.data);
  }
  return { missing: false, entries, corrupt };
}

export async function readEntries(filePath: string): Promise<LedgerEntry[]> {
  const detailed = await readEntriesDetailed(filePath);
  if (detailed.corrupt.length > 0) {
    const first = detailed.corrupt[0];
    throw new Error(`Ledger line ${first.line}: ${first.error}`);
  }
  return detailed.entries;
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
  missing: boolean;
  entries: number;
  corruptLines: number;
  errors: string[];
}

export async function verifyLedger(filePath: string): Promise<VerifyResult> {
  const detailed = await readEntriesDetailed(filePath);
  if (detailed.missing) {
    return { ok: false, missing: true, entries: 0, corruptLines: 0, errors: ['ledger file not found'] };
  }
  const errors: string[] = [];
  for (const c of detailed.corrupt) errors.push(`line ${c.line}: ${c.error}`);
  let prev = GENESIS_HASH;
  for (let i = 0; i < detailed.entries.length; i++) {
    const e = detailed.entries[i];
    if (e.prevHash !== prev) errors.push(`entry ${i + 1} (${e.id}): prevHash mismatch`);
    const { hash, ...rest } = e;
    if (hashEntry(rest) !== hash) errors.push(`entry ${i + 1} (${e.id}): hash mismatch`);
    prev = e.hash;
  }
  return {
    ok: errors.length === 0,
    missing: false,
    entries: detailed.entries.length,
    corruptLines: detailed.corrupt.length,
    errors,
  };
}
