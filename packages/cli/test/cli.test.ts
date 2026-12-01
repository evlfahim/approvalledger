import { describe, it, expect, beforeAll } from 'vitest';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { existsSync } from 'node:fs';

const run = promisify(execFile);
const cli = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist/cli.js');

describe('cli', () => {
  beforeAll(() => {
    if (!existsSync(cli)) throw new Error('CLI not built; run npm run build first');
  });

  it('prints version', async () => {
    const { stdout } = await run('node', [cli, '--version']);
    expect(stdout.trim()).toBe('0.1.0');
  });
});
