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

describe('webview HTML', () => {
  it('includes a CSP meta tag with a random nonce', async () => {
    const { panelHtml, generateNonce } = await import('../src/panel-html.js');
    const html = panelHtml();
    const m = html.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/);
    expect(m).toBeTruthy();
    expect(m![1]).toContain("default-src 'none'");
    const nonceMatch = m![1].match(/script-src 'nonce-([^']+)'/);
    expect(nonceMatch).toBeTruthy();
    const nonce = nonceMatch![1];
    expect(html).toContain(`<script nonce="${nonce}">`);
    // nonce is random, not a timestamp
    expect(nonce).not.toMatch(/^\d{10,}$/);
    expect(nonce.length).toBeGreaterThanOrEqual(16);
    const html2 = panelHtml();
    const nonce2 = html2.match(/script-src 'nonce-([^']+)'/)![1];
    expect(nonce2).not.toBe(nonce);
    expect(generateNonce()).not.toBe(generateNonce());
  });
});
