import { describe, it, expect } from 'vitest';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';
import { resolveCliPath } from '../src/cli-path.js';

const run = promisify(execFile);

describe('vscode extension scaffold', () => {
  it('resolves the CLI entry point', () => {
    const cli = resolveCliPath();
    expect(existsSync(cli)).toBe(true);
  });

  it('CLI runs via the resolved path', async () => {
    const cli = resolveCliPath();
    const { stdout } = await run('node', [cli, '--version']);
    expect(stdout.trim()).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
