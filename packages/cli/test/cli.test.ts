import { describe, it, expect, beforeAll, beforeEach, afterEach } from 'vitest';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';

const run = promisify(execFile);
const cli = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist/cli.js');

let tmp: string;
let ledger: string;

beforeAll(() => {
  if (!existsSync(cli)) throw new Error('CLI not built; run npm run build first');
});

beforeEach(() => {
  tmp = mkdtempSync(path.join(os.tmpdir(), 'approvalledger-'));
  ledger = path.join(tmp, 'ledger.jsonl');
});

afterEach(() => { rmSync(tmp, { recursive: true, force: true }); });

async function cliRun(args: string[]) {
  try {
    const { stdout, stderr } = await run('node', [cli, ...args]);
    return { code: 0, stdout, stderr };
  } catch (err: any) {
    return { code: err.code ?? 1, stdout: err.stdout ?? '', stderr: err.stderr ?? '' };
  }
}

describe('cli', { timeout: 20000 }, () => {
  it('prints version', async () => {
    const { stdout } = await run('node', [cli, '--version']);
    expect(stdout.trim()).toBe('0.1.0');
  });

  it('records an entry and lists it', async () => {
    const rec = await cliRun(['record', '--ledger', ledger, '--agent', 'bot', '--tool', 'shell', '--action', 'rm -rf /tmp/x', '--approver', 'alice', '--cost', '0.01', '--outcome', 'approved']);
    expect(rec.code).toBe(0);
    const entry = JSON.parse(rec.stdout);
    expect(entry.agent).toBe('bot');
    expect(entry.hash).toMatch(/^[0-9a-f]{64}$/);

    const list = await cliRun(['list', '--ledger', ledger]);
    expect(list.code).toBe(0);
    expect(list.stdout).toContain('bot/shell');
    expect(list.stdout).toContain('alice');
  });

  it('verify passes on a fresh ledger and fails on tampering', async () => {
    await cliRun(['record', '--ledger', ledger, '--agent', 'a', '--tool', 't', '--action', 'x', '--approver', 'alice', '--cost', '0', '--outcome', 'approved']);
    const ok = await cliRun(['verify', '--ledger', ledger]);
    expect(ok.code).toBe(0);
    expect(ok.stdout).toContain('verify: OK');

    const { readFileSync, writeFileSync } = await import('node:fs');
    const lines = readFileSync(ledger, 'utf8').trim().split('\n');
    const e = JSON.parse(lines[0]);
    e.cost = 999;
    writeFileSync(ledger, JSON.stringify(e) + '\n');
    const bad = await cliRun(['verify', '--ledger', ledger]);
    expect(bad.code).toBe(1);
    expect(bad.stdout).toContain('verify: FAILED');
  });

  it('list --json outputs valid JSON array', async () => {
    await cliRun(['record', '--ledger', ledger, '--agent', 'a', '--tool', 't', '--action', 'x', '--approver', 'alice', '--cost', '1', '--outcome', 'denied']);
    const list = await cliRun(['list', '--ledger', ledger, '--json']);
    const arr = JSON.parse(list.stdout);
    expect(arr).toHaveLength(1);
    expect(arr[0].outcome).toBe('denied');
  });

  it('record fails with missing options', async () => {
    const r = await cliRun(['record', '--ledger', ledger, '--agent', 'a']);
    expect(r.code).toBe(2);
    expect(r.stderr).toContain('--tool');
  });
});

describe('cli check', { timeout: 20000 }, () => {
  it('allows within budget and denies over budget', async () => {
    await cliRun(['record', '--ledger', ledger, '--agent', 'bot', '--tool', 't', '--action', 'x', '--approver', 'alice', '--cost', '2', '--outcome', 'approved']);
    const ok = await cliRun(['check', '--ledger', ledger, '--agent', 'bot', '--cost', '1', '--budget', '10']);
    expect(ok.code).toBe(0);
    expect(ok.stdout).toContain('ALLOW');
    const deny = await cliRun(['check', '--ledger', ledger, '--agent', 'bot', '--cost', '20', '--budget', '10']);
    expect(deny.code).toBe(1);
    expect(deny.stdout).toContain('DENY');
  });

  it('asks above threshold', async () => {
    await cliRun(['record', '--ledger', ledger, '--agent', 'bot', '--tool', 't', '--action', 'x', '--approver', 'alice', '--cost', '8', '--outcome', 'approved']);
    const r = await cliRun(['check', '--ledger', ledger, '--agent', 'bot', '--cost', '1', '--budget', '10']);
    expect(r.code).toBe(0);
    expect(r.stdout).toContain('ASK');
  });

  it('fails with missing options', async () => {
    const r = await cliRun(['check', '--ledger', ledger, '--agent', 'bot']);
    expect(r.code).toBe(2);
    expect(r.stderr).toContain('--cost');
  });
});

describe('cli verify detailed', { timeout: 20000 }, () => {
  it('reports missing ledger with non-zero exit', async () => {
    const r = await cliRun(['verify', '--ledger', ledger]);
    expect(r.code).toBe(1);
    expect(r.stdout).toContain('MISSING');
  });

  it('reports empty ledger as OK with zero entries', async () => {
    const { writeFileSync } = await import('node:fs');
    writeFileSync(ledger, '');
    const r = await cliRun(['verify', '--ledger', ledger]);
    expect(r.code).toBe(0);
    expect(r.stdout).toContain('entries: 0');
    expect(r.stdout).toContain('verify: OK');
  });

  it('reports corrupt-line count and keeps valid entries', async () => {
    await cliRun(['record', '--ledger', ledger, '--agent', 'a', '--tool', 't', '--action', 'x', '--approver', 'alice', '--cost', '1', '--outcome', 'approved']);
    const { appendFileSync } = await import('node:fs');
    appendFileSync(ledger, 'garbage\n');
    const r = await cliRun(['verify', '--ledger', ledger]);
    expect(r.code).toBe(1);
    expect(r.stdout).toContain('entries: 1');
    expect(r.stdout).toContain('corrupt lines: 1');
  });
});

describe('per-command help', () => {
  it('prints help for each command', { timeout: 30000 }, async () => {
    for (const cmd of ['record', 'list', 'verify', 'check', 'export', 'replay']) {
      const { code, stdout } = await cliRun([cmd, '--help']);
      expect(code).toBe(0);
      expect(stdout).toContain(`Usage: approvalledger ${cmd}`);
    }
  });

  it('record --help documents stdout output', async () => {
    const { stdout } = await cliRun(['record', '--help']);
    expect(stdout).toContain('full entry JSON');
  });

  it('unknown command with --help exits 2', async () => {
    const { code } = await cliRun(['bogus', '--help']);
    expect(code).toBe(2);
  });
});
