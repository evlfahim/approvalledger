#!/usr/bin/env node
import { CORE_VERSION, appendEntry, readEntries, verifyLedger, evaluatePolicy, toCsv, toMarkdown, replay, type NewEntry } from '@approvalledger/core';

const DEFAULT_LEDGER = process.env.APPROVALLEDGER_LEDGER ?? 'ledger.jsonl';

function parseFlags(args: string[]): { positional: string[]; flags: Record<string, string | boolean> } {
  const positional: string[] = [];
  const flags: Record<string, string | boolean> = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = args[i + 1];
      if (next === undefined || next.startsWith('--')) flags[key] = true;
      else { flags[key] = next; i++; }
    } else positional.push(a);
  }
  return { positional, flags };
}

function flagStr(flags: Record<string, string | boolean>, key: string): string | undefined {
  const v = flags[key];
  return typeof v === 'string' ? v : undefined;
}

function usage(): void {
  console.log(`Usage: approvalledger <command> [options]
Commands:
  record   Record a new approval entry
  list     List entries
  verify   Verify the hash chain
  check    Evaluate budget/policy for an agent
  export   Export entries as CSV or Markdown
  replay   Deterministic replay summary
  --version, --help
Options:
  --ledger <path>   Ledger file (default: ${DEFAULT_LEDGER})
Record options: --agent --tool --action --approver --cost --outcome [--timestamp]
List options: --json
Check options: --agent --cost --budget [--ask-threshold]
Export options: --format csv|markdown [--json]
Replay options: --json`);
}


const COMMAND_HELP: Record<string, string> = {
  record: `Usage: approvalledger record --agent <a> --tool <t> --action <a> --approver <who> --cost <n> --outcome <approved|denied|failed> [--timestamp <iso>] [--ledger <path>]

Record a new approval entry. Prints the full entry JSON (including id, prevHash, hash) to stdout on success.
Exit codes: 0 success, 2 bad input.`,
  list: `Usage: approvalledger list [--json] [--ledger <path>]

List entries (human-readable, or JSON with --json).
Exit codes: 0 success.`,
  verify: `Usage: approvalledger verify [--json] [--ledger <path>]

Verify the hash chain. Prints entries, corrupt lines, and OK/FAILED/MISSING.
Exit codes: 0 ok, 1 missing ledger or verification failed.`,
  check: `Usage: approvalledger check --agent <a> --cost <n> --budget <n> [--ask-threshold <0..1>] [--json] [--ledger <path>]

Evaluate budget/policy for an agent.
Exit codes: 0 allow/ask, 1 deny, 2 bad input.`,
  export: `Usage: approvalledger export [--format csv|markdown] [--json] [--ledger <path>]

Export entries as CSV or Markdown (deterministic, byte-identical).
Exit codes: 0 success, 2 bad input.`,
  replay: `Usage: approvalledger replay [--json] [--ledger <path>]

Deterministic replay summary (totals, by agent/outcome, final hash).
Exit codes: 0 success.`,
};

function commandHelp(cmd: string): void {
  const h = COMMAND_HELP[cmd];
  if (h) { console.log(h); return; }
  console.error(`Unknown command: ${cmd}`);
  usage();
  process.exit(2);
}

async function cmdRecord(flags: Record<string, string | boolean>): Promise<void> {
  const ledger = flagStr(flags, 'ledger') ?? DEFAULT_LEDGER;
  const agent = flagStr(flags, 'agent');
  const tool = flagStr(flags, 'tool');
  const action = flagStr(flags, 'action');
  const approver = flagStr(flags, 'approver');
  const outcome = flagStr(flags, 'outcome');
  const costRaw = flagStr(flags, 'cost');
  const timestamp = flagStr(flags, 'timestamp') ?? new Date().toISOString();
  const missing: string[] = [];
  if (!agent) missing.push('--agent');
  if (!tool) missing.push('--tool');
  if (!action) missing.push('--action');
  if (!approver) missing.push('--approver');
  if (!outcome) missing.push('--outcome');
  if (costRaw === undefined) missing.push('--cost');
  if (missing.length) {
    console.error(`Missing required options: ${missing.join(', ')}`);
    process.exit(2);
  }
  const cost = Number(costRaw);
  if (!Number.isFinite(cost) || cost < 0) {
    console.error('--cost must be a non-negative number');
    process.exit(2);
  }
  if (!['approved', 'denied', 'failed'].includes(outcome!)) {
    console.error('--outcome must be one of: approved, denied, failed');
    process.exit(2);
  }
  const partial: NewEntry = { agent: agent!, tool: tool!, action: action!, approver: approver!, timestamp, cost, outcome: outcome as NewEntry['outcome'] };
  const entry = await appendEntry(ledger, partial);
  console.log(JSON.stringify(entry, null, 2));
}

async function cmdList(flags: Record<string, string | boolean>): Promise<void> {
  const ledger = flagStr(flags, 'ledger') ?? DEFAULT_LEDGER;
  const entries = await readEntries(ledger);
  if (flags.json) {
    console.log(JSON.stringify(entries, null, 2));
    return;
  }
  if (entries.length === 0) { console.log('(no entries)'); return; }
  for (const e of entries) {
    console.log(`${e.timestamp}  ${e.outcome.padEnd(8)}  ${e.agent}/${e.tool}  ${e.action}  cost=${e.cost}  by=${e.approver}`);
  }
}

async function cmdVerify(flags: Record<string, string | boolean>): Promise<void> {
  const ledger = flagStr(flags, 'ledger') ?? DEFAULT_LEDGER;
  const result = await verifyLedger(ledger);
  if (flags.json) {
    console.log(JSON.stringify(result, null, 2));
  } else {
    if (result.missing) {
      console.log('verify: MISSING');
      console.error(`ledger not found: ${ledger}`);
    } else {
      console.log(`entries: ${result.entries}`);
      console.log(`corrupt lines: ${result.corruptLines}`);
      if (result.ok) console.log('verify: OK');
      else { console.log('verify: FAILED'); for (const e of result.errors) console.error(`  ${e}`); }
    }
  }
  if (result.missing || !result.ok) process.exit(1);
}


async function cmdCheck(flags: Record<string, string | boolean>): Promise<void> {
  const ledger = flagStr(flags, 'ledger') ?? DEFAULT_LEDGER;
  const agent = flagStr(flags, 'agent');
  const costRaw = flagStr(flags, 'cost');
  const budgetRaw = flagStr(flags, 'budget');
  const missing: string[] = [];
  if (!agent) missing.push('--agent');
  if (costRaw === undefined) missing.push('--cost');
  if (budgetRaw === undefined) missing.push('--budget');
  if (missing.length) {
    console.error(`Missing required options: ${missing.join(', ')}`);
    process.exit(2);
  }
  const cost = Number(costRaw);
  const budget = Number(budgetRaw);
  if (!Number.isFinite(cost) || cost < 0) { console.error('--cost must be a non-negative number'); process.exit(2); }
  if (!Number.isFinite(budget) || budget < 0) { console.error('--budget must be a non-negative number'); process.exit(2); }
  const thresholdRaw = flagStr(flags, 'ask-threshold');
  const askThreshold = thresholdRaw !== undefined ? Number(thresholdRaw) : undefined;
  if (askThreshold !== undefined && (!Number.isFinite(askThreshold) || askThreshold < 0 || askThreshold > 1)) {
    console.error('--ask-threshold must be a number between 0 and 1'); process.exit(2);
  }
  const entries = await readEntries(ledger);
  const result = evaluatePolicy({ agent: agent!, cost, budget, entries, askThreshold });
  if (flags.json) console.log(JSON.stringify(result, null, 2));
  else console.log(`${result.decision.toUpperCase()}  agent=${result.agent}  spent=${result.spent}  projected=${result.projected}  budget=${result.budget}  (${result.reason})`);
  if (result.decision === 'deny') process.exit(1);
}


async function cmdExport(flags: Record<string, string | boolean>): Promise<void> {
  const ledger = flagStr(flags, 'ledger') ?? DEFAULT_LEDGER;
  const format = flagStr(flags, 'format') ?? 'markdown';
  if (format !== 'csv' && format !== 'markdown') { console.error('--format must be csv or markdown'); process.exit(2); }
  const entries = await readEntries(ledger);
  if (flags.json) { console.log(JSON.stringify(entries, null, 2)); return; }
  if (format === 'csv') process.stdout.write(toCsv(entries));
  else process.stdout.write(toMarkdown(entries));
}

async function cmdReplay(flags: Record<string, string | boolean>): Promise<void> {
  const ledger = flagStr(flags, 'ledger') ?? DEFAULT_LEDGER;
  const entries = await readEntries(ledger);
  const result = replay(entries);
  if (flags.json) { console.log(JSON.stringify(result, null, 2)); return; }
  console.log(`entries: ${result.entries}`);
  console.log(`total cost: ${result.totalCost}`);
  console.log('by agent:');
  for (const [agent, r] of Object.entries(result.byAgent)) console.log(`  ${agent}: ${r.count} entries, cost=${r.cost}`);
  console.log('by outcome:');
  for (const [outcome, n] of Object.entries(result.byOutcome)) console.log(`  ${outcome}: ${n}`);
  console.log(`final hash: ${result.finalHash || '(none)'}`);
}

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const cmd = args[0];
  if (cmd === '--version' || cmd === '-v') { console.log(CORE_VERSION); return; }
  if (cmd === '--help' || cmd === '-h' || !cmd) { usage(); return; }
  const { flags } = parseFlags(args.slice(1));
  if (flags['help'] || flags['h']) { commandHelp(cmd); return; }
  if (cmd === 'record') return cmdRecord(flags);
  if (cmd === 'list') return cmdList(flags);
  if (cmd === 'verify') return cmdVerify(flags);
  if (cmd === 'check') return cmdCheck(flags);
  if (cmd === 'export') return cmdExport(flags);
  if (cmd === 'replay') return cmdReplay(flags);
  console.error(`Unknown command: ${cmd}`);
  usage();
  process.exit(2);
}

main().catch((err) => { console.error(err.message ?? err); process.exit(1); });
