import * as vscode from 'vscode';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { resolveCliPath } from './cli-path.js';

const run = promisify(execFile);

export function activate(context: vscode.ExtensionContext): void {
  const disposable = vscode.commands.registerCommand('approvalledger.openPanel', () => {
    const panel = vscode.window.createWebviewPanel(
      'approvalledger',
      'ApprovalLedger',
      vscode.ViewColumn.One,
      { enableScripts: true }
    );
    panel.webview.html = panelHtml(panel.webview);
    panel.webview.onDidReceiveMessage(async (msg: { command?: string }) => {
      if (msg?.command === 'list') {
        const cli = resolveCliPath();
        try {
          const { stdout } = await run('node', [cli, 'list', '--json'], { timeout: 10000 });
          panel.webview.postMessage({ type: 'list', entries: JSON.parse(stdout) });
        } catch (err: any) {
          panel.webview.postMessage({ type: 'error', message: err?.message ?? String(err) });
        }
      }
    });
  });
  context.subscriptions.push(disposable);
}

export function deactivate(): void {}

function panelHtml(webview: vscode.Webview): string {
  const nonce = String(Date.now());
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>ApprovalLedger</title>
<style>body{font-family:var(--vscode-font-family);padding:12px;color:var(--vscode-foreground);}table{border-collapse:collapse;width:100%;}td,th{border:1px solid var(--vscode-panel-border);padding:4px 6px;text-align:left;font-size:12px;}</style>
</head><body>
<h2>ApprovalLedger</h2>
<button id="refresh">Refresh</button>
<pre id="out">Loading…</pre>
<script nonce="${nonce}">
  const vscode = acquireVsCodeApi();
  const out = document.getElementById('out');
  function load(){ vscode.postMessage({command:'list'}); }
  document.getElementById('refresh').addEventListener('click', load);
  window.addEventListener('message', (e) => {
    const m = e.data;
    if (m.type === 'list') {
      const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
      const rows = (m.entries||[]).map(e => '<tr><td>'+esc(e.timestamp)+'</td><td>'+esc(e.agent)+'</td><td>'+esc(e.tool)+'</td><td>'+esc(e.approver)+'</td><td>'+esc(e.cost)+'</td><td>'+esc(e.outcome)+'</td></tr>').join('');
      out.innerHTML = '<table><thead><tr><th>time</th><th>agent</th><th>tool</th><th>approver</th><th>cost</th><th>outcome</th></tr></thead><tbody>'+rows+'</tbody></table>';
    } else if (m.type === 'error') { out.textContent = 'Error: ' + m.message; }
  });
  load();
</script></body></html>`;
}
