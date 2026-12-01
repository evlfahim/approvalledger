import type { LedgerEntry } from './schema.js';

function csvEscape(value: string | number): string {
  const s = String(value);
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function toCsv(entries: LedgerEntry[]): string {
  const header = ['version', 'id', 'agent', 'tool', 'action', 'approver', 'timestamp', 'cost', 'outcome', 'prevHash', 'hash'];
  const lines = [header.join(',')];
  for (const e of entries) {
    lines.push([e.version, e.id, e.agent, e.tool, e.action, e.approver, e.timestamp, e.cost, e.outcome, e.prevHash, e.hash].map(csvEscape).join(','));
  }
  return lines.join('\n') + '\n';
}

export function toMarkdown(entries: LedgerEntry[]): string {
  const lines = ['# ApprovalLedger Export', '', `Entries: ${entries.length}`, '', '| # | Timestamp | Agent | Tool | Action | Approver | Cost | Outcome |', '|---|-----------|-------|------|--------|----------|------|--------|'];
  entries.forEach((e, i) => {
    const cell = (v: string | number) => String(v).replace(/\|/g, '\\|').replace(/\n/g, ' ');
    lines.push(`| ${i + 1} | ${cell(e.timestamp)} | ${cell(e.agent)} | ${cell(e.tool)} | ${cell(e.action)} | ${cell(e.approver)} | ${cell(e.cost)} | ${cell(e.outcome)} |`);
  });
  lines.push('');
  return lines.join('\n');
}

export interface ReplayResult {
  entries: number;
  totalCost: number;
  byAgent: Record<string, { count: number; cost: number }>;
  byOutcome: Record<string, number>;
  finalHash: string;
}

export function replay(entries: LedgerEntry[]): ReplayResult {
  const byAgent: Record<string, { count: number; cost: number }> = {};
  const byOutcome: Record<string, number> = {};
  let totalCost = 0;
  for (const e of entries) {
    totalCost += e.cost;
    if (!byAgent[e.agent]) byAgent[e.agent] = { count: 0, cost: 0 };
    byAgent[e.agent].count += 1;
    byAgent[e.agent].cost += e.cost;
    byOutcome[e.outcome] = (byOutcome[e.outcome] ?? 0) + 1;
  }
  const sortedAgents: Record<string, { count: number; cost: number }> = {};
  for (const k of Object.keys(byAgent).sort()) sortedAgents[k] = byAgent[k];
  const sortedOutcomes: Record<string, number> = {};
  for (const k of Object.keys(byOutcome).sort()) sortedOutcomes[k] = byOutcome[k];
  return {
    entries: entries.length,
    totalCost,
    byAgent: sortedAgents,
    byOutcome: sortedOutcomes,
    finalHash: entries.length ? entries[entries.length - 1].hash : '',
  };
}
