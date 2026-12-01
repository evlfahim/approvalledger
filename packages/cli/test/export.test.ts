import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const run = promisify(execFile);
const CLI = join(__dirname, '..', 'dist', 'cli.js');
let dir: string; let ledger: string;
beforeEach(async () => { dir = await mkdtemp(join(tmpdir(), 'al-export-')); ledger = join(dir, 'ledger.jsonl'); });
afterEach(async () => { await rm(dir, { recursive: true, force: true }); });

async function record(args: string[]) {
  await run('node', [CLI, 'record', '--ledger', ledger, ...args]);
}

describe('export/replay CLI', () => {
  it('exports CSV and markdown', { timeout: 20000 }, async () => {
    await record(['--agent', 'a', '--tool', 't', '--action', 'x', '--approver', 'bob', '--cost', '1', '--outcome', 'approved']);
    const csv = await run('node', [CLI, 'export', '--ledger', ledger, '--format', 'csv']);
    expect(csv.stdout).toContain('agent');
    expect(csv.stdout).toContain('bob');
    const md = await run('node', [CLI, 'export', '--ledger', ledger, '--format', 'markdown']);
    expect(md.stdout).toContain('# ApprovalLedger Export');
  });
  it('replay prints summary and json', { timeout: 20000 }, async () => {
    await record(['--agent', 'a', '--tool', 't', '--action', 'x', '--approver', 'bob', '--cost', '1', '--outcome', 'approved']);
    await record(['--agent', 'a', '--tool', 't', '--action', 'y', '--approver', 'bob', '--cost', '2', '--outcome', 'denied']);
    const out = await run('node', [CLI, 'replay', '--ledger', ledger]);
    expect(out.stdout).toContain('entries: 2');
    expect(out.stdout).toContain('total cost: 3');
    const json = await run('node', [CLI, 'replay', '--ledger', ledger, '--json']);
    const parsed = JSON.parse(json.stdout);
    expect(parsed.entries).toBe(2);
    expect(parsed.byAgent.a.cost).toBe(3);
  });
  it('export rejects bad format', async () => {
    await expect(run('node', [CLI, 'export', '--ledger', ledger, '--format', 'xml'])).rejects.toMatchObject({ code: 2 });
  });
});
